import type { PrismaService } from '../prisma/prisma.service';
jest.mock('@nestjs/common', () => ({
  Injectable: () => (target: any) => target,
  NotFoundException: class NotFoundException extends Error {},
  BadRequestException: class BadRequestException extends Error {},
  ConflictException: class ConflictException extends Error {},
}));
import { AllocationService } from './allocation.service';
import { WorkMode, Shift } from '@prisma/client';

describe('AllocationService capacity and history', () => {
  const actorId = 'user-1';
  const baseDto = {
    employeeId: 'employee-1',
    projectId: 'project-1',
    resourceRequestId: 'request-1',
    allocationPercentage: 40,
    startDate: new Date('2027-01-10'),
    endDate: new Date('2027-01-31'),
    workMode: WorkMode.REMOTE,
    shift: Shift.MORNING,
  };

  function setup(existingAllocations: Array<{ allocationPercentage: number; startDate: Date; endDate: Date | null }> = []) {
    const allocation = {
      id: 'allocation-1',
      employeeId: 'employee-1',
      resourceRequestId: 'request-1',
      allocationPercentage: baseDto.allocationPercentage,
      startDate: baseDto.startDate,
      endDate: baseDto.endDate,
      status: 'CONFIRMED',
    };
    const tx = {
      $queryRaw: jest.fn(),
      employee: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'employee-1',
          status: 'ACTIVE',
          hireDate: new Date('2020-01-01'),
        }),
      },
      project: { findUnique: jest.fn().mockResolvedValue({ id: 'project-1' }) },
      resourceRequest: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'request-1',
          projectId: 'project-1',
          status: 'APPROVED',
          dateRangeStart: new Date('2027-01-01'),
          dateRangeEnd: new Date('2027-02-01'),
        }),
      },
      allocation: {
        findMany: jest.fn().mockResolvedValue(existingAllocations),
        create: jest.fn().mockResolvedValue(allocation),
      },
      auditLog: { create: jest.fn() },
      allocationHistory: { create: jest.fn().mockResolvedValue({ id: 'history-1' }) },
    };
    const prisma = {
      $transaction: jest.fn(async (callback: (transaction: typeof tx) => unknown) => callback(tx)),
      user: { findMany: jest.fn().mockResolvedValue([{ id: 'employee-user-1' }]) },
      notification: { createMany: jest.fn() },
    };
    return { service: new AllocationService(prisma as unknown as PrismaService), tx, prisma };
  }

  it('allows capacity at exactly 100% and records actor history atomically', async () => {
    const { service, tx, prisma } = setup([
      { allocationPercentage: 60, startDate: new Date('2027-01-01'), endDate: new Date('2027-01-20') },
    ]);

    await service.createAllocation(baseDto, actorId);

    expect(tx.allocation.create).toHaveBeenCalled();
    expect(tx.allocationHistory.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ actorId, newPercentage: 40, newStatus: 'CONFIRMED' }),
    }));
    expect(prisma.notification.createMany).toHaveBeenCalledWith({
      data: [{
        userId: 'employee-user-1',
        allocationHistoryId: 'history-1',
        type: 'ALLOCATION_CREATED',
        title: 'New allocation',
        message: 'A new allocation has been added to your profile.',
      }],
      skipDuplicates: true,
    });
  });

  it('rejects overlapping capacity above 100%', async () => {
    const { service, tx } = setup([
      { allocationPercentage: 61, startDate: new Date('2027-01-01'), endDate: new Date('2027-01-20') },
    ]);

    await expect(service.createAllocation(baseDto, actorId))
      .rejects.toThrow('Employee allocation capacity would exceed 100%');
    expect(tx.allocation.create).not.toHaveBeenCalled();
    expect(tx.allocationHistory.create).not.toHaveBeenCalled();
  });

  it('permits non-overlapping allocations and rejects invalid dates or percentages', async () => {
    const { service, tx } = setup([
      { allocationPercentage: 100, startDate: new Date('2027-02-01'), endDate: new Date('2027-02-28') },
    ]);

    await service.createAllocation(baseDto, actorId);
    expect(tx.allocation.create).toHaveBeenCalled();

    await expect(service.createAllocation({ ...baseDto, allocationPercentage: 0 }, actorId))
      .rejects.toThrow('Allocation percentage must be between 1 and 100');
    await expect(service.createAllocation({ ...baseDto, startDate: new Date('2027-02-01'), endDate: new Date('2027-01-01') }, actorId))
      .rejects.toThrow('End date must be on or after start date');
  });

  it('keeps the committed allocation successful when best-effort notification delivery fails', async () => {
    const { service, tx, prisma } = setup();
    prisma.notification.createMany.mockRejectedValue(new Error('notification storage unavailable'));
    await expect(service.createAllocation(baseDto, actorId)).resolves.toMatchObject({
      id: 'allocation-1',
    });
    expect(tx.allocation.create).toHaveBeenCalled();
  });
});
