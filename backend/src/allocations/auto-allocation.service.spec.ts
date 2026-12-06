import type { PrismaService } from '../prisma/prisma.service';

jest.mock('@nestjs/common', () => ({
  Injectable: () => (target: any) => target,
  NotFoundException: class NotFoundException extends Error {},
  BadRequestException: class BadRequestException extends Error {},
  ConflictException: class ConflictException extends Error {},
}));

import { AutoAllocationService } from './auto-allocation.service';

describe('AutoAllocationService', () => {
  const candidate = (overrides: Record<string, unknown> = {}) => ({
    employee: {
      id: 'employee-1',
      employeeNumber: 'E-1',
      firstName: 'Asha',
      lastName: 'Patel',
      title: 'Engineer',
      workMode: 'REMOTE',
      shift: null,
      location: 'Pune',
      availabilityPercentage: 100,
      hireDate: '2020-01-01T00:00:00.000Z',
    },
    score: 90,
    eligible: true,
    capacityAvailable: 100,
    criteria: [],
    matchedSkills: [],
    missingSkills: [],
    employmentDateEligible: true,
    alreadyAllocated: false,
    existingAllocationIds: [],
    ...overrides,
  });

  const request = {
    id: 'request-1',
    title: 'Engineer',
    projectId: 'project-1',
    headcount: 3,
    status: 'APPROVED',
    allocationPercentage: 50,
    dateRangeStart: new Date('2027-01-01'),
    dateRangeEnd: new Date('2027-01-31'),
    allocations: [] as Array<{ employeeId: string }>,
  };

  function setup(options: {
    candidates?: ReturnType<typeof candidate>[];
    request?: typeof request;
    allocationError?: Error;
  } = {}) {
    const resolvedRequest = options.request ?? request;
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      resourceRequest: {
        findUnique: jest.fn().mockResolvedValue(resolvedRequest),
      },
      autoAllocationDecision: {
        create: jest.fn().mockResolvedValue({ id: 'decision-1' }),
      },
      auditLog: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
    };
    const prisma = {
      resourceRequest: {
        findUnique: jest.fn().mockResolvedValue(resolvedRequest),
      },
      autoAllocationDecision: { findMany: jest.fn().mockResolvedValue([]) },
      $transaction: jest.fn(async (callback: (transaction: typeof tx) => unknown) =>
        callback(tx),
      ),
    };
    const matchingService = {
      findCandidates: jest.fn().mockResolvedValue({
        resourceRequestId: 'request-1',
        candidates: options.candidates ?? [candidate()],
      }),
    };
    const allocationService = {
      createAllocationInTransaction: options.allocationError
        ? jest.fn().mockRejectedValue(options.allocationError)
        : jest.fn().mockResolvedValue({
            allocation: {
              id: 'allocation-1',
              employeeId: 'employee-1',
              resourceRequestId: 'request-1',
              allocationPercentage: 50,
              status: 'CONFIRMED',
            },
            historyId: 'history-1',
          }),
      notifyAllocationCreated: jest.fn().mockResolvedValue(undefined),
    };
    const fulfillmentService = {
      lockRequest: jest.fn().mockResolvedValue(undefined),
      reconcile: jest.fn().mockResolvedValue({
        changed: true,
        status: 'APPROVED',
      }),
    };
    const service = new AutoAllocationService(
      prisma as unknown as PrismaService,
      matchingService as any,
      allocationService as any,
      fulfillmentService as any,
    );
    return {
      service,
      prisma,
      tx,
      matchingService,
      allocationService,
      fulfillmentService,
    };
  }

  it('reuses the matching ranking and reports remaining headcount', async () => {
    const { service } = setup({
      candidates: [
        candidate({ score: 95 }),
        candidate({
          employee: { ...candidate().employee, id: 'employee-2', firstName: 'Ravi' },
          score: 80,
        }),
        candidate({
          employee: { ...candidate().employee, id: 'employee-3' },
          eligible: false,
          score: 70,
        }),
      ],
    });

    const result = await service.generateRecommendations('request-1');

    expect(result.candidates.map((item) => item.employee.id)).toEqual([
      'employee-1',
      'employee-2',
    ]);
    expect(result.candidates[0]).toMatchObject({
      rank: 1,
      recommended: true,
      score: 95,
      allocationPercentage: 50,
    });
    expect(result.remainingPositions).toBe(3);
  });

  it('returns a clear explanation when no eligible candidate exists', async () => {
    const { service } = setup({ candidates: [] });

    const result = await service.generateRecommendations('request-1');

    expect(result.eligibleCandidateCount).toBe(0);
    expect(result.message).toMatch(/No eligible candidates/i);
  });

  it('confirms selected candidates and records partial-fulfillment history', async () => {
    const { service, tx, allocationService, fulfillmentService } = setup({
      request: { ...request, headcount: 2 },
    });

    const result = await service.confirm(
      'request-1',
      {
        selectedCandidates: [
          { employeeId: 'employee-1', allocationPercentage: 50 },
        ],
        notes: 'Approved by Resource Manager',
      },
      'resource-manager-1',
    );

    expect(allocationService.createAllocationInTransaction).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        employeeId: 'employee-1',
        projectId: 'project-1',
        resourceRequestId: 'request-1',
        allocationPercentage: 50,
      }),
      'resource-manager-1',
      expect.objectContaining({
        locksAcquired: true,
        initialStatus: 'CONFIRMED',
      }),
    );
    expect(tx.autoAllocationDecision.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        actorId: 'resource-manager-1',
        selectedEmployeeIds: ['employee-1'],
        requestedHeadcount: 2,
        remainingPositions: 2,
        createdAllocationCount: 1,
        unfilledPositions: 1,
      }),
    });
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'AUTO_ALLOCATION_DECISION',
        actorId: 'resource-manager-1',
      }),
    });
    expect(fulfillmentService.reconcile).toHaveBeenCalled();
    expect(allocationService.notifyAllocationCreated).toHaveBeenCalledWith(
      'employee-1',
      'history-1',
    );
    expect(result).toMatchObject({
      createdAllocationCount: 1,
      unfilledPositions: 1,
    });
  });

  it('rejects duplicate employee selections', async () => {
    const { service, prisma } = setup();

    await expect(
      service.confirm(
        'request-1',
        {
          selectedCandidates: [
            { employeeId: 'employee-1' },
            { employeeId: 'employee-1' },
          ],
        },
        'resource-manager-1',
      ),
    ).rejects.toThrow('selected only once');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects a stale candidate that already has an active allocation', async () => {
    const { service } = setup({
      candidates: [candidate({ alreadyAllocated: true })],
    });

    await expect(
      service.confirm(
        'request-1',
        { selectedCandidates: [{ employeeId: 'employee-1' }] },
        'resource-manager-1',
      ),
    ).rejects.toThrow('no longer eligible');
  });

  it('rejects selections larger than the remaining headcount', async () => {
    const { service } = setup({
      request: { ...request, headcount: 1 },
      candidates: [
        candidate(),
        candidate({
          employee: { ...candidate().employee, id: 'employee-2' },
        }),
      ],
    });

    await expect(
      service.confirm(
        'request-1',
        {
          selectedCandidates: [
            { employeeId: 'employee-1' },
            { employeeId: 'employee-2' },
          ],
        },
        'resource-manager-1',
      ),
    ).rejects.toThrow('Only 1 position(s) remain');
  });

  it('does not record a decision when allocation creation fails', async () => {
    const { service, tx } = setup({
      allocationError: new Error('capacity changed'),
    });

    await expect(
      service.confirm(
        'request-1',
        { selectedCandidates: [{ employeeId: 'employee-1' }] },
        'resource-manager-1',
      ),
    ).rejects.toThrow('capacity changed');
    expect(tx.autoAllocationDecision.create).not.toHaveBeenCalled();
    expect(tx.auditLog.create).not.toHaveBeenCalled();
  });

  it('locks employees before the resource request to serialize confirmations', async () => {
    const { service, tx, fulfillmentService } = setup();

    await service.confirm(
      'request-1',
      { selectedCandidates: [{ employeeId: 'employee-1' }] },
      'resource-manager-1',
    );

    expect(tx.$queryRaw).toHaveBeenCalled();
    expect(tx.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
      fulfillmentService.lockRequest.mock.invocationCallOrder[0],
    );
  });
});
