jest.mock('@nestjs/common', () => ({
  Injectable: () => (target: any) => target,
  UnauthorizedException: class UnauthorizedException extends Error {},
  ForbiddenException: class ForbiddenException extends Error {},
}));

jest.mock('@nestjs/jwt', () => ({
  JwtService: class JwtService {},
}));

jest.mock('../prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

jest.mock('bcryptjs', () => {
  const actual = jest.requireActual('bcryptjs');
  return {
    ...actual,
    compare: jest.fn(actual.compare),
  };
});

import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AuthService', () => {
  const passwordHash = bcrypt.hashSync('correct-password', 4);
  const user = {
    id: 'user-1',
    email: 'admin@example.com',
    passwordHash,
    displayName: 'Platform Admin',
    status: 'ACTIVE',
    employeeId: null,
    userRoles: [
      {
        role: {
          name: 'ADMIN',
          rolePermissions: [{ permission: { key: 'employees.manage' } }],
        },
      },
    ],
  };

  const prisma = {
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    refreshSession: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    auditLog: {
      create: jest.fn(),
    },
    $transaction: jest.fn(async (input: any) =>
      typeof input === 'function' ? input(prisma) : Promise.all(input),
    ),
  };
  const jwtService = {
    signAsync: jest.fn().mockResolvedValue('access-token'),
  };
  let service: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new AuthService(
      prisma as unknown as PrismaService,
      jwtService as unknown as JwtService,
    );
  });

  it('authenticates valid credentials and returns a principal', async () => {
    prisma.user.findUnique.mockResolvedValue(user);
    prisma.user.update.mockResolvedValue(user);
    prisma.refreshSession.create.mockResolvedValue({});

    const result = await service.login({
      email: 'ADMIN@example.com',
      password: 'correct-password',
    });

    expect(prisma.user.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { email: 'admin@example.com' },
      }),
    );
    expect(result.accessToken).toBe('access-token');
    expect(result.user.permissions).toEqual(['employees.manage']);
    expect(result.refreshToken).toEqual(expect.any(String));
    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        entityType: 'AUTH_SESSION',
        entityId: 'user-1',
        action: 'LOGIN',
        actorId: 'user-1',
      }),
    });
  });

  it('rejects invalid credentials without revealing which field failed', async () => {
    prisma.user.findUnique.mockResolvedValue(user);

    await expect(
      service.login({
        email: 'admin@example.com',
        password: 'wrong-password',
      }),
    ).rejects.toThrow(new UnauthorizedException('Invalid email or password'));
  });

  it('returns the same error for unknown and existing accounts', async () => {
    prisma.user.findUnique.mockResolvedValue(undefined);

    await expect(
      service.login({
        email: 'unknown@example.com',
        password: 'wrong-password',
      }),
    ).rejects.toThrow(new UnauthorizedException('Invalid email or password'));

    prisma.user.findUnique.mockResolvedValue(user);

    await expect(
      service.login({
        email: 'admin@example.com',
        password: 'wrong-password',
      }),
    ).rejects.toThrow(new UnauthorizedException('Invalid email or password'));
  });

  it('performs a dummy password comparison for an unknown account', async () => {
    prisma.user.findUnique.mockResolvedValue(undefined);

    await expect(
      service.login({
        email: 'unknown@example.com',
        password: 'wrong-password',
      }),
    ).rejects.toThrow(new UnauthorizedException('Invalid email or password'));

    expect(bcrypt.compare).toHaveBeenCalledTimes(1);
    expect((bcrypt.compare as jest.Mock).mock.calls[0][0]).toBe(
      'wrong-password',
    );
    expect((bcrypt.compare as jest.Mock).mock.calls[0][1]).not.toBe(passwordHash);
  });

  it('rejects login for an inactive account', async () => {
    prisma.user.findUnique.mockResolvedValue({ ...user, status: 'INACTIVE' });

    await expect(
      service.login({
        email: 'admin@example.com',
        password: 'correct-password',
      }),
    ).rejects.toThrow(new UnauthorizedException('Invalid email or password'));
  });

  it('rotates a valid refresh session and revokes the old token', async () => {
    prisma.refreshSession.findUnique.mockResolvedValue({
      id: 'session-1',
      tokenHash: expect.any(String),
      userId: user.id,
      expiresAt: new Date(Date.now() + 60000),
      revokedAt: null,
      user,
    });
    prisma.refreshSession.update.mockResolvedValue({});
    prisma.refreshSession.updateMany.mockResolvedValue({ count: 1 });
    prisma.refreshSession.create.mockResolvedValue({});
    prisma.user.findUnique.mockResolvedValue(user);

    const result = await service.refresh('opaque-refresh-token');

    expect(prisma.refreshSession.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({ id: 'session-1', revokedAt: null }),
      data: { revokedAt: expect.any(Date) },
    });
    expect(result.accessToken).toBe('access-token');
    expect(result.refreshToken).toEqual(expect.any(String));
  });

  it('rejects refresh for an inactive account', async () => {
    prisma.refreshSession.findUnique.mockResolvedValue({
      id: 'session-1',
      tokenHash: 'hashed-token',
      userId: user.id,
      expiresAt: new Date(Date.now() + 60000),
      revokedAt: null,
      user: { ...user, status: 'INACTIVE' },
    });

    await expect(service.refresh('opaque-refresh-token')).rejects.toThrow(
      new UnauthorizedException('Refresh session is invalid or expired'),
    );
  });

  it('reloads current role permissions for every authenticated request', async () => {
    prisma.user.findUnique.mockResolvedValue({
      ...user,
      userRoles: [
        {
          role: {
            name: 'EMPLOYEE',
            rolePermissions: [
              { permission: { key: 'employees.read.own' } },
              { permission: { key: 'allocations.read' } },
            ],
          },
        },
        {
          role: {
            name: 'LEARNING_AND_DEVELOPMENT',
            rolePermissions: [
              { permission: { key: 'skills.manage' } },
              { permission: { key: 'allocations.read' } },
            ],
          },
        },
      ],
    });

    const principal = await service.getPrincipal(user.id);

    expect(prisma.user.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: user.id },
        include: expect.any(Object),
      }),
    );
    expect(principal.roles).toEqual([
      'EMPLOYEE',
      'LEARNING_AND_DEVELOPMENT',
    ]);
    expect(principal.permissions).toEqual([
      'employees.read.own',
      'allocations.read',
      'skills.manage',
    ]);
  });
});
