import 'reflect-metadata';

jest.mock('@nestjs/common', () => ({
  BadRequestException: class BadRequestException extends Error {},
  ConflictException: class ConflictException extends Error {},
  ForbiddenException: class ForbiddenException extends Error {},
  Inject: () => () => undefined,
  Injectable: () => (target: any) => target,
  NotFoundException: class NotFoundException extends Error {},
}));

import { ResourceRequestService } from './resource-request.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedUser } from '../auth/auth.types';
import { runWithRequestContext } from '../common/request-context';

const approver: AuthenticatedUser = {
  id: 'manager-1',
  email: 'manager@example.test',
  displayName: 'Resource Manager',
  employeeId: null,
  roles: ['RESOURCE_MANAGER'],
  permissions: ['requests.approve', 'requests.manage'],
};

const projectManager: AuthenticatedUser = {
  id: 'pm-1',
  email: 'pm@example.test',
  displayName: 'Project Manager',
  employeeId: null,
  roles: ['PROJECT_MANAGER'],
  permissions: ['requests.manage'],
};

describe('ResourceRequestService audit trail', () => {
  let prisma: any;
  let service: ResourceRequestService;

  const existingRequest = {
    id: 'request-1',
    title: 'Platform engineer',
    status: 'SUBMITTED',
    requesterId: 'pm-1',
    projectId: 'project-1',
  };

  beforeEach(() => {
    prisma = {
      resourceRequest: {
        findUnique: jest.fn().mockResolvedValue(existingRequest),
        update: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn(),
      },
      resourceRequestSkill: {
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      approvalHistory: {
        create: jest.fn().mockResolvedValue({ id: 'history-1' }),
      },
      notification: { createMany: jest.fn() },
      user: {
        findUnique: jest.fn().mockResolvedValue({ id: 'pm-1', status: 'ACTIVE' }),
        findMany: jest.fn().mockResolvedValue([]),
      },
      auditLog: { create: jest.fn() },
      $transaction: jest.fn(async (input: any) =>
        typeof input === 'function' ? input(prisma) : Promise.all(input),
      ),
    };
    service = new ResourceRequestService(prisma as unknown as PrismaService);
  });

  it('audits approval with the authenticated actor and justification', async () => {
    prisma.resourceRequest.findUnique
      .mockResolvedValueOnce(existingRequest)
      .mockResolvedValueOnce({ ...existingRequest, status: 'APPROVED' });

    await runWithRequestContext(
      { correlationId: 'corr-approve', ipAddress: '198.51.100.9' },
      () =>
        service.updateResourceRequestStatus(
          'request-1',
          { status: 'APPROVED', comment: 'Capacity confirmed for Q1' } as any,
          approver,
        ),
    );

    const auditCall = prisma.auditLog.create.mock.calls[0][0];
    expect(auditCall.data).toMatchObject({
      entityType: 'RESOURCE_REQUEST',
      entityId: 'request-1',
      action: 'APPROVE',
      actorId: 'manager-1',
      actorDisplayName: 'Resource Manager',
      correlationId: 'corr-approve',
      ipAddress: '198.51.100.9',
      justification: 'Capacity confirmed for Q1',
    });
    expect(JSON.parse(auditCall.data.beforeValue).status).toBe('SUBMITTED');
    expect(JSON.parse(auditCall.data.afterValue).status).toBe('APPROVED');
  });

  it('audits rejection with the mandatory reason as justification', async () => {
    prisma.resourceRequest.findUnique
      .mockResolvedValueOnce(existingRequest)
      .mockResolvedValueOnce({ ...existingRequest, status: 'REJECTED' });

    await service.updateResourceRequestStatus(
      'request-1',
      {
        status: 'REJECTED',
        rejectionReason: 'Scope needs clarification before staffing',
      } as any,
      approver,
    );

    const auditCall = prisma.auditLog.create.mock.calls[0][0];
    expect(auditCall.data.action).toBe('REJECT');
    expect(auditCall.data.justification).toBe(
      'Scope needs clarification before staffing',
    );
  });

  it('does not allow a Project Manager to approve a request', async () => {
    await expect(
      service.updateResourceRequestStatus(
        'request-1',
        { status: 'APPROVED' } as any,
        projectManager,
      ),
    ).rejects.toThrow('Permission "requests.approve" is required');

    expect(prisma.resourceRequest.updateMany).not.toHaveBeenCalled();
    expect(prisma.approvalHistory.create).not.toHaveBeenCalled();
  });

  it('does not allow a Project Manager to reject a request', async () => {
    await expect(
      service.updateResourceRequestStatus(
        'request-1',
        {
          status: 'REJECTED',
          rejectionReason: 'Scope needs clarification before staffing',
        } as any,
        projectManager,
      ),
    ).rejects.toThrow('Permission "requests.approve" is required');

    expect(prisma.resourceRequest.updateMany).not.toHaveBeenCalled();
    expect(prisma.approvalHistory.create).not.toHaveBeenCalled();
  });

  it('preserves Project Manager submission and cancellation permissions', async () => {
    prisma.resourceRequest.findUnique
      .mockResolvedValueOnce({ ...existingRequest, status: 'DRAFT' })
      .mockResolvedValueOnce({ ...existingRequest, status: 'SUBMITTED' });
    await service.updateResourceRequestStatus(
      'request-1',
      { status: 'SUBMITTED' } as any,
      projectManager,
    );

    prisma.resourceRequest.findUnique
      .mockResolvedValueOnce(existingRequest)
      .mockResolvedValueOnce({ ...existingRequest, status: 'CANCELLED' });
    await service.updateResourceRequestStatus(
      'request-1',
      { status: 'CANCELLED' } as any,
      projectManager,
    );

    expect(prisma.resourceRequest.updateMany).toHaveBeenCalledTimes(2);
    expect(prisma.approvalHistory.create).toHaveBeenCalledTimes(2);
  });

  it('does not write an approval audit when the transition fails', async () => {
    prisma.resourceRequest.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.updateResourceRequestStatus(
        'request-1',
        { status: 'APPROVED' } as any,
        approver,
      ),
    ).rejects.toThrow('status changed');
    expect(prisma.auditLog.create).not.toHaveBeenCalled();
    expect(prisma.approvalHistory.create).not.toHaveBeenCalled();
  });

  it('does not allow fulfillment to be set manually', async () => {
    await expect(
      service.updateResourceRequestStatus(
        'request-1',
        { status: 'FULFILLED' } as any,
        approver,
      ),
    ).rejects.toThrow(
      'Request fulfillment is managed automatically from confirmed allocations',
    );
    expect(prisma.resourceRequest.updateMany).not.toHaveBeenCalled();
    expect(prisma.approvalHistory.create).not.toHaveBeenCalled();
  });

  it('audits request modification with before/after values', async () => {
    const updated = { ...existingRequest, headcount: 3 };
    prisma.resourceRequest.update.mockResolvedValue(updated);

    await service.updateResourceRequest(
      'request-1',
      { headcount: 3 } as any,
      approver,
    );

    const auditCall = prisma.auditLog.create.mock.calls[0][0];
    expect(auditCall.data.action).toBe('UPDATE');
    expect(auditCall.data.actorId).toBe('manager-1');
    expect(JSON.parse(auditCall.data.afterValue).headcount).toBe(3);
  });
});
