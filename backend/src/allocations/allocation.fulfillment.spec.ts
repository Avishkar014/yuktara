import 'reflect-metadata';

jest.mock('@nestjs/common', () => ({
  Injectable: () => (target: any) => target,
  NotFoundException: class NotFoundException extends Error {},
  BadRequestException: class BadRequestException extends Error {},
  ConflictException: class ConflictException extends Error {},
  ForbiddenException: class ForbiddenException extends Error {},
}));

import { AllocationService } from './allocation.service';

describe('AllocationService fulfillment integration', () => {
  const actorId = 'resource-manager-1';

  function setup(options: {
    allocationStatus?: string;
    duplicate?: boolean;
    reconciliationError?: Error;
  } = {}) {
    let persistedStatus = options.allocationStatus ?? 'PENDING';
    const allocation = {
      id: 'allocation-1',
      employeeId: 'employee-1',
      resourceRequestId: 'request-1',
      allocationPercentage: 50,
      startDate: new Date('2027-01-01'),
      endDate: new Date('2027-01-31'),
      status: persistedStatus,
    };
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      employee: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'employee-1',
          status: 'ACTIVE',
          hireDate: new Date('2020-01-01'),
        }),
      },
      project: {
        findUnique: jest.fn().mockResolvedValue({ id: 'project-1' }),
      },
      resourceRequest: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'request-1',
          projectId: 'project-1',
          status: 'APPROVED',
          dateRangeStart: new Date('2027-01-01'),
          dateRangeEnd: new Date('2027-01-31'),
        }),
      },
      allocation: {
        findUnique: jest.fn().mockImplementation(async () => ({
          ...allocation,
          status: persistedStatus,
        })),
        findFirst: jest.fn().mockResolvedValue(
          options.duplicate
            ? { id: 'existing-allocation', status: 'PENDING' }
            : null,
        ),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockResolvedValue(allocation),
        update: jest.fn().mockImplementation(async ({ data }: any) => {
          persistedStatus = data.status ?? persistedStatus;
          return { ...allocation, ...data };
        }),
      },
      auditLog: { create: jest.fn() },
      allocationHistory: {
        create: jest.fn().mockResolvedValue({ id: 'allocation-history-1' }),
      },
    };
    const fulfillmentService = {
      lockRequest: jest.fn(),
      reconcile: options.reconciliationError
        ? jest.fn().mockRejectedValue(options.reconciliationError)
        : jest.fn(),
    };
    const prisma = {
      $transaction: jest.fn(async (callback: (transaction: typeof tx) => unknown) => {
        const snapshot = persistedStatus;
        try {
          return await callback(tx);
        } catch (error) {
          persistedStatus = snapshot;
          throw error;
        }
      }),
      user: { findMany: jest.fn().mockResolvedValue([]) },
      notification: { createMany: jest.fn() },
    };
    const service = new AllocationService(
      prisma as any,
      fulfillmentService as any,
    );

    return {
      service,
      tx,
      fulfillmentService,
      getPersistedStatus: () => persistedStatus,
    };
  }

  const createDto = {
    employeeId: 'employee-1',
    projectId: 'project-1',
    resourceRequestId: 'request-1',
    allocationPercentage: 50,
    startDate: new Date('2027-01-01'),
    endDate: new Date('2027-01-31'),
  } as any;

  it('prevents duplicate active allocations for the same employee and request', async () => {
    const { service, tx } = setup({ duplicate: true });

    await expect(service.createAllocation(createDto, actorId)).rejects.toThrow(
      'Employee already has an active allocation for this resource request',
    );
    expect(tx.allocation.create).not.toHaveBeenCalled();
  });

  it('reconciles fulfillment when an allocation is confirmed', async () => {
    const { service, fulfillmentService } = setup({
      allocationStatus: 'PENDING',
    });

    await service.updateAllocationStatus(
      'allocation-1',
      { status: 'CONFIRMED' as any },
      actorId,
    );

    expect(fulfillmentService.reconcile).toHaveBeenCalledWith(
      expect.anything(),
      'request-1',
      actorId,
      { reason: null },
    );
  });

  it('reconciles fulfillment reversal when a confirmed allocation is released', async () => {
    const { service, fulfillmentService } = setup({
      allocationStatus: 'CONFIRMED',
    });

    await service.updateAllocationStatus(
      'allocation-1',
      { status: 'RELEASED' as any, reason: 'Project ended' },
      actorId,
    );

    expect(fulfillmentService.reconcile).toHaveBeenCalledWith(
      expect.anything(),
      'request-1',
      actorId,
      expect.objectContaining({
        reverseWhenBelow: true,
        reason: 'Project ended',
      }),
    );
  });

  it('reconciles fulfillment reversal when a confirmed allocation is cancelled', async () => {
    const { service, fulfillmentService } = setup({
      allocationStatus: 'CONFIRMED',
    });

    await service.cancelAllocation('allocation-1', actorId);

    expect(fulfillmentService.reconcile).toHaveBeenCalledWith(
      expect.anything(),
      'request-1',
      actorId,
      expect.objectContaining({ reverseWhenBelow: true }),
    );
  });

  it('rolls back the allocation mutation when reconciliation fails', async () => {
    const { service, getPersistedStatus } = setup({
      allocationStatus: 'PENDING',
      reconciliationError: new Error('reconciliation failed'),
    });

    await expect(
      service.updateAllocationStatus(
        'allocation-1',
        { status: 'CONFIRMED' as any },
        actorId,
      ),
    ).rejects.toThrow('reconciliation failed');
    expect(getPersistedStatus()).toBe('PENDING');
  });
});
