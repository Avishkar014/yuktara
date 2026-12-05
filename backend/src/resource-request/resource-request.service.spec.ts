import 'reflect-metadata';

jest.mock('@nestjs/common', () => ({
  BadRequestException: class BadRequestException extends Error {},
  ConflictException: class ConflictException extends Error {},
  ForbiddenException: class ForbiddenException extends Error {},
  Inject: () => () => undefined,
  Injectable: () => (target: any) => target,
  NotFoundException: class NotFoundException extends Error {},
}));

import { RequestStatus, Shift, WorkMode } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ResourceRequestService } from './resource-request.service';

describe('ResourceRequestService createResourceRequest', () => {
  let prisma: any;
  let service: ResourceRequestService;

  const requester = {
    id: 'requester-1',
    displayName: 'Project Manager',
    email: 'project.manager@example.test',
  };

  const createdRequest = {
    id: 'request-1',
    projectId: 'project-1',
    requesterId: requester.id,
    title: 'Backend developer',
    status: RequestStatus.DRAFT,
  };

  const validPayload = {
    title: 'Backend developer',
    projectId: 'project-1',
    headcount: 2,
    allocationPercentage: 50,
    dateRangeStart: new Date('2026-12-01'),
    dateRangeEnd: new Date('2026-12-31'),
    workMode: WorkMode.HYBRID,
    shift: Shift.MORNING,
    location: 'Pune',
    status: RequestStatus.DRAFT,
    priority: 5,
  };

  beforeEach(() => {
    prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue(requester),
        findMany: jest.fn().mockResolvedValue([]),
      },
      project: {
        findUnique: jest.fn().mockResolvedValue({ id: 'project-1' }),
      },
      skill: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'skill-1' },
          { id: 'skill-2' },
        ]),
      },
      resourceRequest: {
        create: jest.fn().mockResolvedValue(createdRequest),
      },
      approvalHistory: {
        create: jest.fn().mockResolvedValue({ id: 'history-1' }),
      },
      notification: {
        createMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      auditLog: {
        create: jest.fn().mockResolvedValue({ id: 'audit-1' }),
      },
      $transaction: jest.fn(async (callback: any) => callback(prisma)),
    };

    service = new ResourceRequestService(
      prisma as unknown as PrismaService,
    );
  });

  it('rejects an invalid project before creating the resource request', async () => {
    prisma.project.findUnique.mockResolvedValue(null);

    await expect(
      service.createResourceRequest(validPayload as any, requester.id),
    ).rejects.toThrow('Project not found');

    expect(prisma.resourceRequest.create).not.toHaveBeenCalled();
    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });

  it('uses Prisma 7 checked relation inputs for the project and nested skills', async () => {
    await service.createResourceRequest(
      {
        ...validPayload,
        mandatorySkills: [
          { skillId: 'skill-1', minimumProficiency: 4 },
        ],
        preferredSkills: [
          { skillId: 'skill-2', minimumProficiency: 2 },
        ],
      } as any,
      requester.id,
    );

    expect(prisma.resourceRequest.create).toHaveBeenCalledTimes(1);
    const createData = prisma.resourceRequest.create.mock.calls[0][0].data;

    expect(createData).not.toHaveProperty('projectId');
    expect(createData.project).toEqual({
      connect: { id: 'project-1' },
    });
    expect(createData.resourceRequestSkills.create).toEqual([
      {
        skill: { connect: { id: 'skill-1' } },
        mandatory: true,
        minimumProficiency: 4,
      },
      {
        skill: { connect: { id: 'skill-2' } },
        mandatory: false,
        minimumProficiency: 2,
      },
    ]);
    expect(prisma.skill.findMany).toHaveBeenCalledWith({
      where: { id: { in: ['skill-1', 'skill-2'] } },
      select: { id: true },
    });
  });

  it('rejects a request that references a missing skill', async () => {
    prisma.skill.findMany.mockResolvedValue([{ id: 'skill-1' }]);

    await expect(
      service.createResourceRequest(
        {
          ...validPayload,
          mandatorySkills: [
            { skillId: 'skill-1', minimumProficiency: 4 },
            { skillId: 'missing-skill', minimumProficiency: 3 },
          ],
        } as any,
        requester.id,
      ),
    ).rejects.toThrow('Skill not found: missing-skill');

    expect(prisma.resourceRequest.create).not.toHaveBeenCalled();
  });

  it('rejects an end date before the start date', async () => {
    await expect(
      service.createResourceRequest(
        {
          ...validPayload,
          dateRangeEnd: new Date('2026-11-30'),
        } as any,
        requester.id,
      ),
    ).rejects.toThrow('dateRangeEnd must be on or after dateRangeStart');

    expect(prisma.resourceRequest.create).not.toHaveBeenCalled();
    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });

  it('rejects an expected fulfillment date before the start date', async () => {
    await expect(
      service.createResourceRequest(
        {
          ...validPayload,
          expectedFulfillmentDate: new Date('2026-11-30'),
        } as any,
        requester.id,
      ),
    ).rejects.toThrow(
      'expectedFulfillmentDate must be on or after dateRangeStart',
    );

    expect(prisma.resourceRequest.create).not.toHaveBeenCalled();
    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });

  it('persists the transformed expected fulfillment date', async () => {
    await service.createResourceRequest(
      {
        ...validPayload,
        expectedFulfillmentDate: '2026-12-15T00:00:00.000Z',
      } as any,
      requester.id,
    );

    expect(prisma.resourceRequest.create).toHaveBeenCalledTimes(1);
    expect(
      prisma.resourceRequest.create.mock.calls[0][0].data
        .expectedFulfillmentDate,
    ).toEqual(new Date('2026-12-15T00:00:00.000Z'));
  });

  it('rejects duplicate mandatory skill IDs', async () => {
    await expect(
      service.createResourceRequest(
        {
          ...validPayload,
          mandatorySkills: [
            { skillId: 'skill-1', minimumProficiency: 4 },
            { skillId: 'skill-1', minimumProficiency: 3 },
          ],
        } as any,
        requester.id,
      ),
    ).rejects.toThrow(
      'mandatorySkills must not contain duplicate skill IDs',
    );

    expect(prisma.resourceRequest.create).not.toHaveBeenCalled();
  });

  it('rejects duplicate preferred skill IDs', async () => {
    await expect(
      service.createResourceRequest(
        {
          ...validPayload,
          preferredSkills: [
            { skillId: 'skill-1', minimumProficiency: 2 },
            { skillId: 'skill-1', minimumProficiency: 3 },
          ],
        } as any,
        requester.id,
      ),
    ).rejects.toThrow(
      'preferredSkills must not contain duplicate skill IDs',
    );

    expect(prisma.resourceRequest.create).not.toHaveBeenCalled();
  });

  it('rejects a skill listed as both mandatory and preferred', async () => {
    await expect(
      service.createResourceRequest(
        {
          ...validPayload,
          mandatorySkills: [
            { skillId: 'skill-1', minimumProficiency: 4 },
          ],
          preferredSkills: [
            { skillId: 'skill-1', minimumProficiency: 2 },
          ],
        } as any,
        requester.id,
      ),
    ).rejects.toThrow('Skill skill-1 cannot be both mandatory and preferred');

    expect(prisma.resourceRequest.create).not.toHaveBeenCalled();
  });

  it('persists approval history, audit history, and notifications for submitted requests', async () => {
    prisma.user.findMany.mockResolvedValue([{ id: 'approver-1' }]);
    prisma.resourceRequest.create.mockResolvedValue({
      ...createdRequest,
      status: RequestStatus.SUBMITTED,
    });

    await service.createResourceRequest(
      {
        ...validPayload,
        status: RequestStatus.SUBMITTED,
        businessJustification: 'Capacity is required for the December release.',
      } as any,
      requester.id,
    );

    expect(prisma.approvalHistory.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        resourceRequestId: 'request-1',
        previousStatus: RequestStatus.DRAFT,
        newStatus: RequestStatus.SUBMITTED,
        actorId: requester.id,
      }),
    });
    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        entityType: 'RESOURCE_REQUEST',
        entityId: 'request-1',
        action: 'CREATE',
        actorId: requester.id,
      }),
    });
    expect(prisma.notification.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          userId: 'approver-1',
          resourceRequestId: 'request-1',
          approvalHistoryId: 'history-1',
        }),
      ],
      skipDuplicates: true,
    });
  });
});
