import type { PrismaService } from '../prisma/prisma.service';
jest.mock('@nestjs/common', () => ({
  Injectable: () => (target: any) => target,
  ConflictException: class ConflictException extends Error {},
  NotFoundException: class NotFoundException extends Error {},
}));
import { EmployeeMatchingDataService } from './employee-matching-data.service';

describe('EmployeeMatchingDataService', () => {
  const actor = { id: 'user-1', displayName: 'Test User' };

  it('creates domain experience and an audit record transactionally', async () => {
    const tx = {
      employee: { findUnique: jest.fn().mockResolvedValue({ id: 'employee-1' }) },
      employeeDomainExperience: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'experience-1', employeeId: 'employee-1', domain: 'Banking' }),
      },
      auditLog: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
    };
    const prisma = { $transaction: jest.fn(async (callback: (value: typeof tx) => unknown) => callback(tx)) };
    const service = new EmployeeMatchingDataService(prisma as unknown as PrismaService);

    await expect(service.createDomainExperience('employee-1', {
      domain: 'Banking',
      yearsOfExperience: 5,
    }, actor)).resolves.toMatchObject({ id: 'experience-1' });
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ entityType: 'EMPLOYEE_DOMAIN_EXPERIENCE', action: 'CREATE' }),
    });
  });

  it('rejects duplicate domains case-insensitively', async () => {
    const tx = {
      employee: { findUnique: jest.fn().mockResolvedValue({ id: 'employee-1' }) },
      employeeDomainExperience: { findFirst: jest.fn().mockResolvedValue({ id: 'existing' }) },
      auditLog: { create: jest.fn() },
    };
    const prisma = { $transaction: jest.fn(async (callback: (value: typeof tx) => unknown) => callback(tx)) };
    const service = new EmployeeMatchingDataService(prisma as unknown as PrismaService);

    await expect(service.createDomainExperience('employee-1', {
      domain: 'Banking',
      yearsOfExperience: 5,
    }, actor)).rejects.toThrow('already has experience recorded');
  });

  it('upserts preferences and audits the update', async () => {
    const tx = {
      employee: { findUnique: jest.fn().mockResolvedValue({ id: 'employee-1' }) },
      employeePreference: {
        findUnique: jest.fn().mockResolvedValue({ id: 'preference-1' }),
        update: jest.fn().mockResolvedValue({ id: 'preference-1', preferredLocations: ['Bengaluru'] }),
        create: jest.fn(),
      },
      auditLog: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
    };
    const prisma = { $transaction: jest.fn(async (callback: (value: typeof tx) => unknown) => callback(tx)) };
    const service = new EmployeeMatchingDataService(prisma as unknown as PrismaService);

    await service.updatePreference('employee-1', {
      preferredLocations: ['Bengaluru'],
      preferredWorkModes: ['REMOTE'],
      preferredDomains: [],
      preferredRoles: [],
    }, actor);

    expect(tx.employeePreference.update).toHaveBeenCalled();
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ entityType: 'EMPLOYEE_PREFERENCE', action: 'UPDATE' }),
    });
  });
});
