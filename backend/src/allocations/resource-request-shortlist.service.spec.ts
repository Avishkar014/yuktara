import 'reflect-metadata';

jest.mock('@nestjs/common', () => ({
  Injectable: () => (target: any) => target,
  BadRequestException: class BadRequestException extends Error {},
  ConflictException: class ConflictException extends Error {},
  NotFoundException: class NotFoundException extends Error {},
}));

import { Prisma } from '@prisma/client';
import { ResourceRequestShortlistService } from './resource-request-shortlist.service';

describe('ResourceRequestShortlistService', () => {
  const actorId = 'resource-manager-1';
  const requestId = 'request-1';
  const employeeId = 'employee-1';

  function setup(options: {
    requestStatus?: string;
    eligible?: boolean;
    existing?: boolean;
    createError?: Error;
  } = {}) {
    const created = {
      id: 'shortlist-1',
      resourceRequestId: requestId,
      employeeId,
      shortlistedById: actorId,
      notes: 'Strong match',
      createdAt: new Date('2026-12-03T00:00:00.000Z'),
      updatedAt: new Date('2026-12-03T00:00:00.000Z'),
      employee: {
        id: employeeId,
        employeeNumber: 'E-1',
        firstName: 'Asha',
        lastName: 'Patel',
        title: 'Engineer',
        workMode: 'REMOTE',
        shift: null,
        location: 'Pune',
        availabilityPercentage: 80,
      },
      shortlistedBy: {
        id: actorId,
        displayName: 'Resource Manager',
        email: 'manager@example.test',
      },
    };
    const request = {
      id: requestId,
      projectId: 'project-1',
      status: options.requestStatus ?? 'APPROVED',
    };
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      resourceRequest: {
        findUnique: jest.fn().mockResolvedValue(request),
      },
      resourceRequestShortlist: {
        findUnique: jest.fn().mockResolvedValue(
          options.existing
            ? {
                id: 'existing-shortlist',
                resourceRequestId: requestId,
                employeeId,
                shortlistedById: actorId,
                notes: null,
              }
            : null,
        ),
        findMany: jest.fn().mockResolvedValue([created]),
        create: jest.fn().mockImplementation(async () => {
          if (options.createError) throw options.createError;
          return created;
        }),
        update: jest.fn().mockResolvedValue({
          ...created,
          notes: 'Updated note',
        }),
        delete: jest.fn().mockResolvedValue(created),
      },
      auditLog: { create: jest.fn() },
    };
    const matchingService = {
      findCandidates: jest.fn().mockResolvedValue({
        resourceRequestId: requestId,
        candidates: [
          {
            employee: { id: employeeId },
            eligible: options.eligible ?? true,
          },
        ],
      }),
    };
    const fulfillmentService = {
      lockRequest: jest.fn(),
    };
    const prisma = {
      resourceRequest: { findUnique: jest.fn().mockResolvedValue(request) },
      resourceRequestShortlist: {
        findMany: jest.fn().mockResolvedValue([created]),
      },
      $transaction: jest.fn(
        async (callback: (transaction: typeof tx) => unknown) => callback(tx),
      ),
    };
    const service = new ResourceRequestShortlistService(
      prisma as any,
      matchingService as any,
      fulfillmentService as any,
    );

    return {
      service,
      tx,
      prisma,
      matchingService,
      fulfillmentService,
      created,
    };
  }

  it('persists an eligible matching candidate with the acting user and notes', async () => {
    const { service, tx, matchingService } = setup();

    const result = await service.addCandidate(
      requestId,
      { employeeId, notes: ' Strong match ' },
      actorId,
    );

    expect(matchingService.findCandidates).toHaveBeenCalledWith(
      requestId,
      tx,
    );
    expect(tx.resourceRequestShortlist.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          resourceRequestId: requestId,
          employeeId,
          shortlistedById: actorId,
          notes: 'Strong match',
        },
      }),
    );
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        entityType: 'RESOURCE_REQUEST_SHORTLIST',
        action: 'CREATE',
        actorId,
      }),
    });
    expect(result).toMatchObject({ id: 'shortlist-1', employeeId });
  });

  it('rejects candidates that are not eligible matching results', async () => {
    const { service, tx } = setup({ eligible: false });

    await expect(
      service.addCandidate(requestId, { employeeId }, actorId),
    ).rejects.toThrow(
      'Only eligible candidates returned by matching can be shortlisted',
    );
    expect(tx.resourceRequestShortlist.create).not.toHaveBeenCalled();
  });

  it('rejects shortlisting for requests that are not approved', async () => {
    const { service, tx } = setup({ requestStatus: 'SUBMITTED' });

    await expect(
      service.addCandidate(requestId, { employeeId }, actorId),
    ).rejects.toThrow(
      'Candidates can only be shortlisted for approved resource requests',
    );
    expect(tx.resourceRequestShortlist.create).not.toHaveBeenCalled();
  });

  it('rejects duplicate shortlist entries', async () => {
    const { service, tx } = setup({ existing: true });

    await expect(
      service.addCandidate(requestId, { employeeId }, actorId),
    ).rejects.toThrow(
      'Employee is already shortlisted for this resource request',
    );
    expect(tx.resourceRequestShortlist.create).not.toHaveBeenCalled();
  });

  it('converts a concurrent unique-constraint conflict into a safe conflict response', async () => {
    const uniqueError = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed',
      { code: 'P2002', clientVersion: '7.10.1' },
    );
    const { service } = setup({ createError: uniqueError });

    await expect(
      service.addCandidate(requestId, { employeeId }, actorId),
    ).rejects.toThrow(
      'Employee is already shortlisted for this resource request',
    );
  });

  it('serializes additions with employee and request row locks', async () => {
    const { service, tx, fulfillmentService } = setup();

    await service.addCandidate(requestId, { employeeId }, actorId);

    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(fulfillmentService.lockRequest).toHaveBeenCalledWith(
      tx,
      requestId,
    );
    expect(tx.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
      fulfillmentService.lockRequest.mock.invocationCallOrder[0],
    );
  });

  it('lists persisted shortlist entries with employee and actor details', async () => {
    const { service, prisma } = setup();

    const result = await service.listShortlist(requestId);

    expect(prisma.resourceRequestShortlist.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { resourceRequestId: requestId },
      }),
    );
    expect(result[0]).toMatchObject({
      employeeId,
      employee: { firstName: 'Asha' },
      shortlistedBy: { displayName: 'Resource Manager' },
    });
  });

  it('updates shortlist notes and audits the change', async () => {
    const { service, tx } = setup({ existing: true });

    const result = await service.updateNotes(
      requestId,
      employeeId,
      { notes: 'Updated note' },
      actorId,
    );

    expect(tx.resourceRequestShortlist.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { notes: 'Updated note' },
      }),
    );
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'UPDATE_NOTES' }),
    });
    expect(result.notes).toBe('Updated note');
  });

  it('removes a shortlisted candidate and preserves an audit record', async () => {
    const { service, tx } = setup({ existing: true });

    const result = await service.removeCandidate(
      requestId,
      employeeId,
      actorId,
    );

    expect(tx.resourceRequestShortlist.delete).toHaveBeenCalled();
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'DELETE' }),
    });
    expect(result).toEqual({ success: true });
  });
});
