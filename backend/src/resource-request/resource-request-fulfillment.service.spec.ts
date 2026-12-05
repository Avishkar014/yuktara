import 'reflect-metadata';

jest.mock('@nestjs/common', () => ({
  Injectable: () => (target: any) => target,
  Logger: class Logger {
    error = jest.fn();
    warn = jest.fn();
  },
  NotFoundException: class NotFoundException extends Error {},
}));

import { Prisma, RequestStatus } from '@prisma/client';
import { ResourceRequestFulfillmentService } from './resource-request-fulfillment.service';

describe('ResourceRequestFulfillmentService', () => {
  const actorId = 'resource-manager-1';

  function setup(options: {
    status?: RequestStatus;
    headcount?: number;
    allocations?: Array<{
      employeeId: string;
      status: 'PENDING' | 'CONFIRMED' | 'RELEASED' | 'CANCELLED';
    }>;
  }) {
    const request = {
      id: 'request-1',
      title: 'Cloud engineer',
      headcount: options.headcount ?? 2,
      status: options.status ?? RequestStatus.APPROVED,
      requesterId: 'project-manager-1',
    };
    const allocations = options.allocations ?? [];

    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      resourceRequest: {
        findUnique: jest.fn().mockImplementation(async () => ({ ...request })),
        updateMany: jest.fn().mockImplementation(async ({ data }: any) => {
          if (request.status !== (options.status ?? RequestStatus.APPROVED)) {
            return { count: 0 };
          }
          Object.assign(request, data);
          return { count: 1 };
        }),
      },
      allocation: {
        findMany: jest.fn().mockImplementation(async ({ where }: any) => {
          const matching = allocations.filter(
            (allocation) =>
              allocation.status === where.status &&
              allocation.employeeId,
          );
          return Array.from(
            new Map(
              matching.map((allocation) => [
                allocation.employeeId,
                { employeeId: allocation.employeeId },
              ]),
            ).values(),
          );
        }),
      },
      user: {
        findUnique: jest.fn().mockImplementation(async ({ where }: any) => {
          if (where.id === actorId) {
            return {
              id: actorId,
              displayName: 'Resource Manager',
              email: 'manager@example.test',
            };
          }
          return { id: where.id, status: 'ACTIVE' };
        }),
      },
      approvalHistory: {
        create: jest.fn().mockResolvedValue({ id: 'approval-history-1' }),
      },
      auditLog: { create: jest.fn() },
      notification: { create: jest.fn() },
    };

    return {
      request,
      tx: tx as unknown as Prisma.TransactionClient,
      mocks: tx,
      service: new ResourceRequestFulfillmentService(),
    };
  }

  it('keeps a partially fulfilled request approved', async () => {
    const { service, tx, request, mocks } = setup({
      headcount: 2,
      allocations: [
        { employeeId: 'employee-1', status: 'CONFIRMED' },
      ],
    });

    const result = await service.reconcile(tx, request.id, actorId);

    expect(result).toMatchObject({
      changed: false,
      status: RequestStatus.APPROVED,
      confirmedEmployeeCount: 1,
    });
    expect(mocks.resourceRequest.updateMany).not.toHaveBeenCalled();
    expect(mocks.approvalHistory.create).not.toHaveBeenCalled();
  });

  it('fulfills a request at exactly the required headcount', async () => {
    const { service, tx, request, mocks } = setup({
      headcount: 2,
      allocations: [
        { employeeId: 'employee-1', status: 'CONFIRMED' },
        { employeeId: 'employee-2', status: 'CONFIRMED' },
      ],
    });

    const result = await service.reconcile(tx, request.id, actorId);

    expect(result).toMatchObject({
      changed: true,
      status: RequestStatus.FULFILLED,
      confirmedEmployeeCount: 2,
    });
    expect(request.status).toBe(RequestStatus.FULFILLED);
    expect(mocks.approvalHistory.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        previousStatus: RequestStatus.APPROVED,
        newStatus: RequestStatus.FULFILLED,
        action: 'FULFILL',
        actorId,
      }),
    });
    expect(mocks.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        entityType: 'RESOURCE_REQUEST',
        action: 'FULFILL',
      }),
    });
    expect(mocks.notification.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'project-manager-1',
        type: 'REQUEST_FULFILLED',
        resourceRequestId: request.id,
      }),
    });
  });

  it('keeps a fulfilled request fulfilled when confirmed allocations exceed headcount', async () => {
    const { service, tx, request, mocks } = setup({
      status: RequestStatus.FULFILLED,
      headcount: 1,
      allocations: [
        { employeeId: 'employee-1', status: 'CONFIRMED' },
        { employeeId: 'employee-2', status: 'CONFIRMED' },
      ],
    });

    const result = await service.reconcile(tx, request.id, actorId);

    expect(result).toMatchObject({
      changed: false,
      status: RequestStatus.FULFILLED,
      confirmedEmployeeCount: 2,
    });
    expect(mocks.resourceRequest.updateMany).not.toHaveBeenCalled();
  });

  it('does not count pending allocations', async () => {
    const { service, tx, request, mocks } = setup({
      headcount: 1,
      allocations: [
        { employeeId: 'employee-1', status: 'PENDING' },
      ],
    });

    const result = await service.reconcile(tx, request.id, actorId);

    expect(result.confirmedEmployeeCount).toBe(0);
    expect(result.status).toBe(RequestStatus.APPROVED);
    expect(mocks.allocation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: 'CONFIRMED' }),
        distinct: ['employeeId'],
      }),
    );
  });

  it('counts each confirmed employee only once', async () => {
    const { service, tx, request } = setup({
      headcount: 2,
      allocations: [
        { employeeId: 'employee-1', status: 'CONFIRMED' },
        { employeeId: 'employee-1', status: 'CONFIRMED' },
      ],
    });

    const result = await service.reconcile(tx, request.id, actorId);

    expect(result).toMatchObject({
      changed: false,
      status: RequestStatus.APPROVED,
      confirmedEmployeeCount: 1,
    });
  });

  it('reverses fulfillment when a release leaves too few confirmed employees', async () => {
    const { service, tx, request, mocks } = setup({
      status: RequestStatus.FULFILLED,
      headcount: 2,
      allocations: [
        { employeeId: 'employee-1', status: 'CONFIRMED' },
        { employeeId: 'employee-2', status: 'RELEASED' },
      ],
    });

    const result = await service.reconcile(tx, request.id, actorId, {
      reverseWhenBelow: true,
      reason: 'Allocation released',
    });

    expect(result).toMatchObject({
      changed: true,
      status: RequestStatus.APPROVED,
      confirmedEmployeeCount: 1,
    });
    expect(mocks.approvalHistory.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        previousStatus: RequestStatus.FULFILLED,
        newStatus: RequestStatus.APPROVED,
        comment: 'Allocation released',
      }),
    });
    expect(mocks.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'FULFILL_REVERSED' }),
    });
  });

  it('does not count cancelled allocations', async () => {
    const { service, tx, request } = setup({
      status: RequestStatus.FULFILLED,
      headcount: 1,
      allocations: [
        { employeeId: 'employee-1', status: 'CANCELLED' },
      ],
    });

    const result = await service.reconcile(tx, request.id, actorId, {
      reverseWhenBelow: true,
    });

    expect(result).toMatchObject({
      changed: true,
      status: RequestStatus.APPROVED,
      confirmedEmployeeCount: 0,
    });
  });

  it.each([
    RequestStatus.REJECTED,
    RequestStatus.CANCELLED,
  ])('does not overwrite an unrelated %s request state', async (status) => {
    const { service, tx, request, mocks } = setup({
      status,
      headcount: 1,
      allocations: [
        { employeeId: 'employee-1', status: 'CONFIRMED' },
      ],
    });

    const result = await service.reconcile(tx, request.id, actorId, {
      reverseWhenBelow: true,
    });

    expect(result).toMatchObject({ changed: false, status });
    expect(request.status).toBe(status);
    expect(mocks.resourceRequest.updateMany).not.toHaveBeenCalled();
  });

  it('serializes reconciliation with a request row lock', async () => {
    const { service, tx, request, mocks } = setup({
      headcount: 1,
      allocations: [
        { employeeId: 'employee-1', status: 'CONFIRMED' },
      ],
    });

    await service.reconcile(tx, request.id, actorId);

    expect(mocks.$queryRaw).toHaveBeenCalledTimes(1);
    expect(mocks.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.allocation.findMany.mock.invocationCallOrder[0],
    );
  });
});
