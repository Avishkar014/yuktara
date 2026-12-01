import 'reflect-metadata';

jest.mock('@nestjs/common', () => ({
  BadRequestException: class BadRequestException extends Error {},
  ConflictException: class ConflictException extends Error {},
  ForbiddenException: class ForbiddenException extends Error {},
  Inject: () => () => undefined,
  Injectable: () => (target: any) => target,
  NotFoundException: class NotFoundException extends Error {},
}));

import { EmployeesService } from './employees.service';
import { PrismaService } from '../prisma/prisma.service';
import { runWithRequestContext } from '../common/request-context';

describe('EmployeesService audit trail', () => {
  const actor = { id: 'admin-1', displayName: 'Platform Admin' };
  let prisma: any;
  let service: EmployeesService;

  beforeEach(() => {
    prisma = {
      employee: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
        update: jest.fn(),
      },
      skill: { findUnique: jest.fn() },
      employeeSkill: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      certification: {
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      user: {
        findUnique: jest.fn().mockResolvedValue(null),
        update: jest.fn(),
      },
      allocation: { count: jest.fn().mockResolvedValue(0) },
      auditLog: { create: jest.fn() },
      $transaction: jest.fn(async (input: any) =>
        typeof input === 'function' ? input(prisma) : Promise.all(input),
      ),
    };
    service = new EmployeesService(prisma as unknown as PrismaService);
  });

  it('audits employee creation with the authenticated actor and context', async () => {
    const created = {
      id: 'employee-1',
      employeeNumber: 'E100',
      firstName: 'Asha',
      lastName: 'Rao',
      email: 'asha@example.test',
      status: 'ACTIVE',
    };
    prisma.employee.create.mockResolvedValue(created);

    await runWithRequestContext(
      { correlationId: 'corr-emp', ipAddress: '203.0.113.7' },
      () =>
        service.createEmployee(
          {
            employeeNumber: 'E100',
            firstName: 'Asha',
            lastName: 'Rao',
            email: 'asha@example.test',
            workMode: 'REMOTE',
            hireDate: new Date('2024-01-01'),
          } as any,
          actor,
        ),
    );

    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        entityType: 'EMPLOYEE',
        entityId: 'employee-1',
        action: 'CREATE',
        actorId: 'admin-1',
        actorDisplayName: 'Platform Admin',
        correlationId: 'corr-emp',
        ipAddress: '203.0.113.7',
      }),
    });
  });

  it('links a matching provisioned account to a new employee and audits the link transactionally', async () => {
    const created = {
      id: 'employee-2',
      employeeNumber: 'E101',
      firstName: 'Grace',
      lastName: 'Hopper',
      email: 'grace@example.test',
      status: 'ACTIVE',
    };
    prisma.employee.create.mockResolvedValue(created);
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-2',
      email: 'grace@example.test',
      employeeId: null,
    });
    prisma.user.update.mockResolvedValue({
      id: 'user-2',
      email: 'grace@example.test',
      employeeId: 'employee-2',
    });

    await service.createEmployee(
      {
        employeeNumber: 'E101',
        firstName: 'Grace',
        lastName: 'Hopper',
        email: 'GRACE@EXAMPLE.TEST',
        workMode: 'REMOTE',
        hireDate: new Date('2024-01-01'),
      } as any,
      actor,
    );

    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { email: 'grace@example.test' },
    });
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user-2' },
      data: { employeeId: 'employee-2' },
    });
    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        entityType: 'USER',
        entityId: 'user-2',
        action: 'LINK_EMPLOYEE_PROFILE',
        actorId: 'admin-1',
      }),
    });
  });

  it('audits certification updates with accurate before/after values', async () => {
    const before = {
      id: 'cert-1',
      employeeId: 'employee-1',
      name: 'AWS',
      status: 'ACTIVE',
      expiryDate: new Date('2026-12-01'),
    };
    const after = { ...before, status: 'EXPIRED' };
    prisma.certification.findFirst.mockResolvedValue(before);
    prisma.certification.update.mockResolvedValue(after);

    await service.updateCertification(
      'employee-1',
      'cert-1',
      { status: 'EXPIRED' } as any,
      actor,
    );

    const auditCall = prisma.auditLog.create.mock.calls[0][0];
    expect(auditCall.data.entityType).toBe('CERTIFICATION');
    expect(auditCall.data.action).toBe('UPDATE');
    expect(JSON.parse(auditCall.data.beforeValue).status).toBe('ACTIVE');
    expect(JSON.parse(auditCall.data.afterValue).status).toBe('EXPIRED');
    expect(auditCall.data.actorId).toBe('admin-1');
  });

  it('rolls back employee update when the audit write fails', async () => {
    const existing = {
      id: 'employee-1',
      email: 'asha@example.test',
      employeeNumber: 'E100',
    };
    prisma.employee.findUnique.mockResolvedValue(existing);
    prisma.employee.update.mockResolvedValue({ ...existing, title: 'Lead' });
    prisma.auditLog.create.mockRejectedValue(new Error('audit write failed'));

    // The mock transaction propagates the rejection exactly like Prisma
    // aborts the enclosing transaction (real rollback verified separately
    // in the opt-in PostgreSQL integration suite).
    await expect(
      service.updateEmployee('employee-1', { title: 'Lead' } as any, actor),
    ).rejects.toThrow('audit write failed');
    expect(prisma.$transaction).toHaveBeenCalled();
  });

  it('audits skill removal with the prior state preserved', async () => {
    const employeeSkill = {
      id: 'skill-link-1',
      employeeId: 'employee-1',
      skillId: 'skill-1',
      proficiencyLevel: 4,
    };
    prisma.employeeSkill.findUnique.mockResolvedValue(employeeSkill);
    prisma.employeeSkill.delete.mockResolvedValue(employeeSkill);

    await service.removeEmployeeSkill('employee-1', 'skill-1', actor);

    const auditCall = prisma.auditLog.create.mock.calls[0][0];
    expect(auditCall.data.action).toBe('DELETE');
    expect(JSON.parse(auditCall.data.beforeValue).proficiencyLevel).toBe(4);
    expect(auditCall.data.afterValue).toBeNull();
  });
});
