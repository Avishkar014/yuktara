jest.mock('@nestjs/common', () => ({
  BadRequestException: class BadRequestException extends Error {},
  ForbiddenException: class ForbiddenException extends Error {},
  Injectable: () => (target: any) => target,
  NotFoundException: class NotFoundException extends Error {},
}));

jest.mock('../prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

import {
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { UsersService } from './users.service';

const admin = {
  id: 'admin-1',
  email: 'admin@example.test',
  displayName: 'Administrator',
  employeeId: null,
  roles: ['ADMIN'],
  permissions: ['users.manage'],
};

describe('UsersService', () => {
  it('rejects self role assignment', async () => {
    const service = new UsersService({} as any);

    await expect(
      service.assignRoles('admin-1', ['role-1'], admin),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects self deactivation', async () => {
    const service = new UsersService({} as any);

    await expect(
      service.setUserStatus('admin-1', 'INACTIVE', admin),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects role management by a non-administrator', async () => {
    const service = new UsersService({} as any);
    const manager = {
      ...admin,
      id: 'manager-1',
      roles: ['RESOURCE_MANAGER'],
    };

    await expect(
      service.assignRoles('user-2', ['role-1'], manager),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects permission changes to the ADMIN role', async () => {
    const prisma = {
      role: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'admin-role',
          name: 'ADMIN',
          rolePermissions: [],
        }),
      },
    };
    const service = new UsersService(prisma as any);

    await expect(
      service.updateRolePermissions('admin-role', ['permission-1'], admin),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects unknown role assignments', async () => {
    const prisma = {
      user: {
        findUnique: jest.fn(),
      },
      role: {
        findMany: jest.fn(),
      },
      $transaction: jest.fn().mockImplementation(async (operation: any) => {
        if (Array.isArray(operation)) {
          return [
            {
              id: 'user-2',
              userRoles: [{ role: { id: 'role-1', name: 'EMPLOYEE' } }],
            },
            [],
          ];
        }
        return operation({
          userRole: {
            deleteMany: jest.fn(),
            createMany: jest.fn(),
          },
          user: {
            findUnique: jest.fn().mockResolvedValue({
              userRoles: [{ role: { id: 'role-1', name: 'EMPLOYEE' } }],
            }),
          },
          auditLog: { create: jest.fn() },
        });
      }),
    };
    const service = new UsersService(prisma as any);

    await expect(
      service.assignRoles('user-2', ['missing-role'], admin),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('records an audit event when assigning user roles', async () => {
    const auditLog = { create: jest.fn().mockResolvedValue({}) };
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-2',
          userRoles: [{ role: { id: 'role-1', name: 'EMPLOYEE' } }],
        }),
      },
      role: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'role-2', name: 'PROJECT_MANAGER' },
        ]),
      },
      $transaction: jest.fn().mockImplementation(async (operation: any) => {
        if (Array.isArray(operation)) {
          return [
            {
              id: 'user-2',
              userRoles: [{ role: { id: 'role-1', name: 'EMPLOYEE' } }],
            },
            [{ id: 'role-2', name: 'PROJECT_MANAGER' }],
          ];
        }
        return operation({
          userRole: {
            deleteMany: jest.fn(),
            createMany: jest.fn(),
          },
          user: {
            findUnique: jest.fn().mockResolvedValue({
              id: 'user-2',
              userRoles: [
                { role: { id: 'role-2', name: 'PROJECT_MANAGER' } },
              ],
            }),
          },
          auditLog,
        });
      }),
    };
    const service = new UsersService(prisma as any);

    await service.assignRoles('user-2', ['role-2'], admin);

    expect(auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        entityType: 'USER_ROLE',
        entityId: 'user-2',
        action: 'ASSIGN_ROLES',
        actorId: 'admin-1',
        beforeValue: JSON.stringify({ roles: ['EMPLOYEE'] }),
        afterValue: JSON.stringify({ roles: ['PROJECT_MANAGER'] }),
      }),
    });
  });

  it('records an audit event when changing role permissions', async () => {
    const auditLog = { create: jest.fn().mockResolvedValue({}) };
    const prisma = {
      role: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'role-2',
          name: 'PROJECT_MANAGER',
          rolePermissions: [
            { permission: { key: 'projects.read' } },
          ],
        }),
        findMany: jest.fn().mockResolvedValue([]),
      },
      permission: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'permission-1', key: 'projects.manage' },
        ]),
      },
      $transaction: jest.fn().mockImplementation(async (operation: any) => {
        if (Array.isArray(operation)) {
          return [[], []];
        }
        return operation({
          rolePermission: {
            deleteMany: jest.fn(),
            createMany: jest.fn(),
          },
          auditLog,
        });
      }),
    };
    const service = new UsersService(prisma as any);

    await service.updateRolePermissions('role-2', ['permission-1'], admin);

    expect(auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        entityType: 'ROLE_PERMISSION',
        entityId: 'role-2',
        action: 'UPDATE_PERMISSIONS',
        actorId: 'admin-1',
        beforeValue: JSON.stringify({ permissions: ['projects.read'] }),
        afterValue: JSON.stringify({ permissions: ['projects.manage'] }),
      }),
    });
  });

  it('records an audit event and revokes sessions when deactivating a user', async () => {
    const auditLog = { create: jest.fn().mockResolvedValue({}) };
    const refreshSession = { updateMany: jest.fn().mockResolvedValue({ count: 1 }) };
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-2',
          status: 'ACTIVE',
          userRoles: [],
        }),
        update: jest.fn().mockResolvedValue({
          id: 'user-2',
          status: 'INACTIVE',
        }),
      },
      refreshSession,
      $transaction: jest.fn().mockImplementation(async (operation: any) =>
        operation({
          user: {
            update: jest.fn().mockResolvedValue({
              id: 'user-2',
              status: 'INACTIVE',
            }),
          },
          refreshSession,
          auditLog,
        }),
      ),
    };
    const service = new UsersService(prisma as any);

    await service.setUserStatus('user-2', 'INACTIVE', admin);

    expect(refreshSession.updateMany).toHaveBeenCalledWith({
      where: { userId: 'user-2', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
    expect(auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        entityType: 'USER',
        entityId: 'user-2',
        action: 'DEACTIVATE',
        actorId: 'admin-1',
        beforeValue: JSON.stringify({ status: 'ACTIVE' }),
        afterValue: JSON.stringify({ status: 'INACTIVE' }),
      }),
    });
  });
});
