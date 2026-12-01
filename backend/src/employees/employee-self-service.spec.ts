import 'reflect-metadata';
jest.mock('@nestjs/common', () => ({
  BadRequestException: class BadRequestException extends Error {},
  ConflictException: class ConflictException extends Error {},
  ForbiddenException: class ForbiddenException extends Error {},
  NotFoundException: class NotFoundException extends Error {},
  Inject: () => () => undefined,
  Injectable: () => (target: any) => target,
}));

import { BadRequestException, NotFoundException } from '@nestjs/common';
import { EmployeesService } from './employees.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedUser } from '../auth/auth.types';

const principal: AuthenticatedUser = {
  id: 'user-1',
  email: 'ada@example.test',
  displayName: 'Ada Employee',
  employeeId: 'employee-1',
  roles: ['EMPLOYEE'],
  permissions: ['employees.read.own', 'employees.update.own'],
};

describe('Employee self-service service', () => {
  let service: EmployeesService;
  let prisma: any;
  let tx: any;

  beforeEach(() => {
    tx = {
      employee: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };
    prisma = {
      employee: { findUnique: jest.fn() },
      $transaction: jest.fn((callback: (client: unknown) => unknown) =>
        callback(tx),
      ),
    };
    service = new EmployeesService(prisma as PrismaService);
  });

  it('derives employee ID from the authenticated principal and audits allowed edits', async () => {
    const before = {
      id: 'employee-1',
      firstName: 'Ada',
      email: 'ada@example.test',
      phone: null,
      skills: [],
      certifications: [],
    };
    const after = { ...before, phone: '+1-555-0100' };
    tx.employee.findUnique.mockResolvedValue(before);
    tx.employee.update.mockResolvedValue(after);

    const result = await service.updateOwnProfile(principal, {
      phone: '+1-555-0100',
    });

    expect(result.phone).toBe('+1-555-0100');
    expect(tx.employee.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'employee-1' } }),
    );
    expect(tx.employee.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'employee-1' },
        data: { phone: '+1-555-0100' },
      }),
    );
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        entityType: 'EMPLOYEE',
        entityId: 'employee-1',
        action: 'SELF_SERVICE_UPDATE',
        actorId: 'user-1',
      }),
    });
  });

  it('rejects protected fields and never calls the database', async () => {
    await expect(
      service.updateOwnProfile(principal, {
        email: 'attacker@example.test',
      } as any),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects a client-supplied employee identity instead of trusting it', async () => {
    await expect(
      service.updateOwnProfile(principal, {
        employeeId: 'employee-victim',
        location: 'London',
      } as any),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects self-service actions when the authenticated user has no linked employee', async () => {
    await expect(
      service.getOwnProfile({ ...principal, employeeId: null }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.getOwnProfile({ ...principal, employeeId: null }),
    ).rejects.toThrow('No employee profile is linked to your account');
    expect(prisma.employee.findUnique).not.toHaveBeenCalled();
  });

  it('uses the principal employee ID for self-service skill writes', async () => {
    const skillResult = { id: 'employee-skill-1' };
    const serviceSpy = jest
      .spyOn(service, 'addEmployeeSkill')
      .mockResolvedValue(skillResult as any);

    await service.addOwnSkill(principal, {
      skillId: 'skill-1',
      proficiencyLevel: 4,
    });

    expect(serviceSpy).toHaveBeenCalledWith(
      'employee-1',
      expect.objectContaining({ skillId: 'skill-1' }),
      principal,
    );
  });

  it('keeps employee mutation and audit inside the same transaction callback', async () => {
    const before = {
      id: 'employee-1',
      phone: null,
      skills: [],
      certifications: [],
    };
    tx.employee.findUnique.mockResolvedValue(before);
    tx.employee.update.mockResolvedValue({ ...before, phone: '555' });
    tx.auditLog.create.mockRejectedValue(new Error('audit unavailable'));

    await expect(
      service.updateOwnProfile(principal, { phone: '555' }),
    ).rejects.toThrow('audit unavailable');
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.employee.update).toHaveBeenCalled();
    expect(tx.auditLog.create).toHaveBeenCalled();
  });
});
