import 'reflect-metadata';

jest.mock('@nestjs/common', () => ({
  BadRequestException: class BadRequestException extends Error {},
  ConflictException: class ConflictException extends Error {},
  ForbiddenException: class ForbiddenException extends Error {},
  Inject: () => () => undefined,
  Injectable: () => (target: any) => target,
  NotFoundException: class NotFoundException extends Error {},
}));

import { InterviewStatus, NotificationType, RequestStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ResourceRequestService } from './resource-request.service';

describe('ResourceRequestService lifecycle completion', () => {
  let prisma: any;
  let service: ResourceRequestService;

  const actor = {
    id: 'manager-1',
    displayName: 'Resource Manager',
    email: 'manager@example.test',
    permissions: ['requests.manage', 'requests.approve'],
  };

  beforeEach(() => {
    prisma = {
      resourceRequest: {
        findUnique: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      approvalHistory: {
        create: jest.fn().mockResolvedValue({ id: 'history-1' }),
      },
      auditLog: {
        create: jest.fn().mockResolvedValue({ id: 'audit-1' }),
      },
      notification: {
        createMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'requester-1',
          status: 'ACTIVE',
        }),
        findMany: jest.fn().mockResolvedValue([{ id: 'approver-1' }]),
      },
      $transaction: jest.fn(async (callback: any) => callback(prisma)),
    };
    service = new ResourceRequestService(prisma as unknown as PrismaService);
  });

  it('validates and records a valid interview transition', async () => {
    prisma.resourceRequest.findUnique.mockResolvedValue({
      id: 'request-1',
      interviewRequired: true,
      interviewStatus: InterviewStatus.PENDING,
      interviewScheduledAt: null,
      interviewOutcome: null,
    });
    prisma.resourceRequest.update.mockResolvedValue({
      id: 'request-1',
      interviewRequired: true,
      interviewStatus: InterviewStatus.SCHEDULED,
      interviewScheduledAt: new Date('2026-12-20T10:00:00.000Z'),
      interviewOutcome: null,
    });

    await service.updateInterview(
      'request-1',
      {
        status: InterviewStatus.SCHEDULED,
        scheduledAt: new Date('2026-12-20T10:00:00.000Z'),
      } as any,
      actor as any,
    );

    expect(prisma.resourceRequest.update).toHaveBeenCalledWith({
      where: { id: 'request-1' },
      data: expect.objectContaining({
        interviewStatus: InterviewStatus.SCHEDULED,
        interviewScheduledAt: new Date('2026-12-20T10:00:00.000Z'),
      }),
    });
    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'UPDATE_INTERVIEW' }),
    });
  });

  it('rejects invalid interview transitions and missing scheduled dates', async () => {
    prisma.resourceRequest.findUnique.mockResolvedValue({
      id: 'request-1',
      interviewRequired: true,
      interviewStatus: InterviewStatus.PASSED,
      interviewScheduledAt: null,
      interviewOutcome: 'Strong response',
    });

    await expect(
      service.updateInterview(
        'request-1',
        { status: InterviewStatus.SCHEDULED } as any,
        actor as any,
      ),
    ).rejects.toThrow('scheduledAt is required');

    await expect(
      service.updateInterview(
        'request-1',
        { status: InterviewStatus.PENDING } as any,
        actor as any,
      ),
    ).rejects.toThrow('Invalid interview status transition');
  });

  it('enforces interview update authorization', async () => {
    await expect(
      service.updateInterview(
        'request-1',
        { status: InterviewStatus.PENDING } as any,
        { ...actor, permissions: [] } as any,
      ),
    ).rejects.toThrow('requests.manage');
  });

  it('expires only eligible overdue requests and records history, audit and notifications', async () => {
    prisma.resourceRequest.findMany.mockResolvedValue([
      {
        id: 'request-1',
        title: 'Expired role',
        requesterId: 'requester-1',
        status: RequestStatus.APPROVED,
        expectedFulfillmentDate: new Date('2026-01-01'),
        dateRangeEnd: new Date('2026-02-01'),
      },
    ]);
    prisma.resourceRequest.updateMany.mockResolvedValue({ count: 1 });

    const result = await service.expireOverdueRequests(
      undefined,
      new Date('2026-12-06T00:00:00.000Z'),
    );

    expect(result.expiredCount).toBe(1);
    expect(result.expiredRequestIds).toEqual(['request-1']);
    expect(prisma.resourceRequest.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'request-1',
          status: RequestStatus.APPROVED,
        }),
        data: { status: RequestStatus.EXPIRED },
      }),
    );
    expect(prisma.approvalHistory.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'EXPIRE',
        actorId: null,
        actorDisplayName: 'System',
      }),
    });
    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'EXPIRE' }),
    });
    expect(prisma.notification.createMany).toHaveBeenCalledWith({
      data: expect.arrayContaining([
        expect.objectContaining({
          type: NotificationType.REQUEST_EXPIRED,
          resourceRequestId: 'request-1',
        }),
      ]),
      skipDuplicates: true,
    });
  });

  it('is idempotent when no eligible request remains', async () => {
    prisma.resourceRequest.findMany.mockResolvedValue([]);

    await expect(
      service.expireOverdueRequests(
        undefined,
        new Date('2026-12-06T00:00:00.000Z'),
      ),
    ).resolves.toMatchObject({ expiredCount: 0, expiredRequestIds: [] });
    expect(prisma.approvalHistory.create).not.toHaveBeenCalled();
    expect(prisma.notification.createMany).not.toHaveBeenCalled();
  });
});
