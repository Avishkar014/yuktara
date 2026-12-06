import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedUser } from '../auth/auth.types';
import {
  ApprovalAction,
  InterviewStatus,
  NotificationType,
  Prisma,
  RequestStatus,
} from '@prisma/client';
import { CreateResourceRequestDto } from './create-resource-request.dto';
import { UpdateResourceRequestDto } from './update-resource-request.dto';
import { AddMandatorySkillDto } from './add-mandatory-skill.dto';
import { AddPreferredSkillDto } from './add-preferred-skill.dto';
import { UpdateRequestSkillDto } from './update-request-skill.dto';
import { UpdateRequestStatusDto } from './update-request-status.dto';
import { UpdateResourceRequestInterviewDto } from './update-resource-request-interview.dto';
import { validate } from 'class-validator';
import { plainToInstance, classToPlain } from 'class-transformer';
import { buildAuditRecord } from '../audit/audit-record';
import { getResourceRequestExpiryDays } from '../common/runtime-config';

@Injectable()
export class ResourceRequestService {
  constructor(@Inject(PrismaService) private prisma: PrismaService) {}

  private static readonly allowedTransitions: Record<RequestStatus, RequestStatus[]> = {
    [RequestStatus.DRAFT]: [RequestStatus.SUBMITTED, RequestStatus.CANCELLED],
    [RequestStatus.SUBMITTED]: [
      RequestStatus.APPROVED,
      RequestStatus.REJECTED,
      RequestStatus.DRAFT,
      RequestStatus.CANCELLED,
      RequestStatus.EXPIRED,
    ],
    [RequestStatus.APPROVED]: [
      RequestStatus.CANCELLED,
      RequestStatus.EXPIRED,
    ],
    [RequestStatus.REJECTED]: [RequestStatus.DRAFT],
    [RequestStatus.FULFILLED]: [],
    [RequestStatus.CANCELLED]: [],
    [RequestStatus.EXPIRED]: [],
  };

  private static readonly actionByTargetStatus: Record<RequestStatus, ApprovalAction> = {
    [RequestStatus.SUBMITTED]: ApprovalAction.SUBMIT,
    [RequestStatus.APPROVED]: ApprovalAction.APPROVE,
    [RequestStatus.REJECTED]: ApprovalAction.REJECT,
    [RequestStatus.DRAFT]: ApprovalAction.RETURN_FOR_EDIT,
    [RequestStatus.CANCELLED]: ApprovalAction.CANCEL,
    [RequestStatus.FULFILLED]: ApprovalAction.FULFILL,
    [RequestStatus.EXPIRED]: ApprovalAction.EXPIRE,
  };

  private static readonly notificationTypeByAction: Record<ApprovalAction, NotificationType> = {
    [ApprovalAction.SUBMIT]: NotificationType.REQUEST_SUBMITTED,
    [ApprovalAction.APPROVE]: NotificationType.REQUEST_APPROVED,
    [ApprovalAction.REJECT]: NotificationType.REQUEST_REJECTED,
    [ApprovalAction.RETURN_FOR_EDIT]: NotificationType.REQUEST_RETURNED,
    [ApprovalAction.CANCEL]: NotificationType.REQUEST_CANCELLED,
    [ApprovalAction.FULFILL]: NotificationType.REQUEST_FULFILLED,
    [ApprovalAction.EXPIRE]: NotificationType.REQUEST_EXPIRED,
  };

  private static requiredPermissionFor(targetStatus: RequestStatus) {
    if (
      targetStatus === RequestStatus.APPROVED ||
      targetStatus === RequestStatus.REJECTED ||
      targetStatus === RequestStatus.FULFILLED ||
      targetStatus === RequestStatus.EXPIRED
    ) {
      return 'requests.approve';
    }

    return 'requests.manage';
  }

  async createResourceRequest(
    data: CreateResourceRequestDto,
    requesterId: string,
  ) {
    data = plainToInstance(CreateResourceRequestDto, data);
    const dtoErrors = await validate(data);
    if (dtoErrors.length > 0) {
      const errors = dtoErrors.map(e => Object.values(e.constraints || {}));
      throw new BadRequestException({
        message: 'Validation failed',
        errors,
      });
    }

    if (
      data.status !== RequestStatus.DRAFT &&
      data.status !== RequestStatus.SUBMITTED
    ) {
      throw new BadRequestException(
        'New resource requests can only be created as DRAFT or SUBMITTED',
      );
    }

    if (data.dateRangeEnd && data.dateRangeEnd < data.dateRangeStart) {
      throw new BadRequestException(
        'dateRangeEnd must be on or after dateRangeStart',
      );
    }

    if (
      data.expectedFulfillmentDate &&
      data.expectedFulfillmentDate < data.dateRangeStart
    ) {
      throw new BadRequestException(
        'expectedFulfillmentDate must be on or after dateRangeStart',
      );
    }

    const mandatorySkillIds = (data.mandatorySkills ?? []).map(
      (skill) => skill.skillId,
    );
    const preferredSkillIds = (data.preferredSkills ?? []).map(
      (skill) => skill.skillId,
    );
    if (new Set(mandatorySkillIds).size !== mandatorySkillIds.length) {
      throw new BadRequestException(
        'mandatorySkills must not contain duplicate skill IDs',
      );
    }
    if (new Set(preferredSkillIds).size !== preferredSkillIds.length) {
      throw new BadRequestException(
        'preferredSkills must not contain duplicate skill IDs',
      );
    }
    const mandatorySkillIdSet = new Set(mandatorySkillIds);
    const overlappingSkillId = preferredSkillIds.find((skillId) =>
      mandatorySkillIdSet.has(skillId),
    );
    if (overlappingSkillId) {
      throw new BadRequestException(
        `Skill ${overlappingSkillId} cannot be both mandatory and preferred`,
      );
    }

    const requester = await this.prisma.user.findUnique({
      where: { id: requesterId },
      select: { id: true, displayName: true, email: true },
    });

    if (!requester) {
      throw new NotFoundException('Authenticated requester not found');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const project = await tx.project.findUnique({
        where: { id: data.projectId },
        select: { id: true },
      });

      if (!project) {
        throw new NotFoundException('Project not found');
      }

      const skillIds = Array.from(
        new Set([
          ...(data.mandatorySkills ?? []).map((skill) => skill.skillId),
          ...(data.preferredSkills ?? []).map((skill) => skill.skillId),
        ]),
      );
      if (skillIds.length > 0) {
        const existingSkills = await tx.skill.findMany({
          where: { id: { in: skillIds } },
          select: { id: true },
        });
        const existingSkillIds = new Set(
          existingSkills.map((skill) => skill.id),
        );
        const missingSkillId = skillIds.find(
          (skillId) => !existingSkillIds.has(skillId),
        );
        if (missingSkillId) {
          throw new NotFoundException(`Skill not found: ${missingSkillId}`);
        }
      }

      const createData: Prisma.ResourceRequestCreateInput = {
        project: {
          connect: { id: data.projectId },
        },
        requesterId,
        title: data.title,
        description: data.description,
        headcount: data.headcount,
        experienceRange: data.experienceRange,
        mandatoryCertificationName: data.mandatoryCertificationName,
        requiredDomain: data.requiredDomain,
        preferredDomains: data.preferredDomains ?? [],
        allocationPercentage: data.allocationPercentage,
        dateRangeStart: data.dateRangeStart,
        dateRangeEnd: data.dateRangeEnd ?? data.dateRangeStart,
        workMode: data.workMode,
        location: data.location ?? '',
        shift: data.shift,
        priority: data.priority,
        billingStatus: data.billingStatus,
        businessJustification: data.businessJustification,
        expectedFulfillmentDate: data.expectedFulfillmentDate,
        interviewRequired: data.interviewRequired ?? false,
        interviewStatus:
          data.interviewRequired
            ? InterviewStatus.PENDING
            : InterviewStatus.NOT_REQUIRED,
        status: data.status,
        resourceRequestSkills: {
          create: [
            ...(data.mandatorySkills ?? []).map((skill) => ({
              skill: {
                connect: { id: skill.skillId },
              },
              mandatory: true,
              minimumProficiency: skill.minimumProficiency,
            })),
            ...(data.preferredSkills ?? []).map((skill) => ({
              skill: {
                connect: { id: skill.skillId },
              },
              mandatory: false,
              minimumProficiency: skill.minimumProficiency ?? 1,
            })),
          ],
        },
      };

      const resourceRequest = await tx.resourceRequest.create({
        data: createData,
      });

      const notificationRows: Prisma.NotificationCreateManyInput[] = [];
      if (data.status === RequestStatus.SUBMITTED) {
        const history = await tx.approvalHistory.create({
          data: {
            resourceRequestId: resourceRequest.id,
            previousStatus: RequestStatus.DRAFT,
            newStatus: RequestStatus.SUBMITTED,
            action: ApprovalAction.SUBMIT,
            actorId: requester.id,
            actorDisplayName: requester.displayName,
            actorEmail: requester.email,
            comment: data.businessJustification ?? null,
          },
        });

        const recipients = await this.findApproverRecipientIds(tx);
        if (recipients.length > 0) {
          notificationRows.push(...recipients.map((userId) => ({
              userId,
              type: NotificationType.REQUEST_SUBMITTED,
              title: 'Resource request submitted',
              message: `"${resourceRequest.title}" was submitted for approval.`,
              resourceRequestId: resourceRequest.id,
              approvalHistoryId: history.id,
            })));
        }
      }

      await tx.auditLog.create({
        data: buildAuditRecord({
          entityType: 'RESOURCE_REQUEST',
          entityId: resourceRequest.id,
          action: 'CREATE',
          actorId: requester.id,
          actorDisplayName: requester.displayName,
          after: resourceRequest,
          justification: data.businessJustification ?? null,
        }),
      });

      return { resourceRequest, notificationRows };
    });
    await this.createNotificationsBestEffort(result.notificationRows);
    return classToPlain(result.resourceRequest) as any;
  }

  async getResourceRequest(
    id: string,
    viewer?: { requesterId: string; canReadAll: boolean },
  ) {
    const resourceRequest = await this.prisma.resourceRequest.findUnique({
      where: { id },
      include: {
        project: true,
        resourceRequestSkills: {
          include: {
            skill: true,
          },
        },
      },
    });

    if (!resourceRequest) {
      throw new NotFoundException('Resource request not found');
    }
    if (
      viewer &&
      !viewer.canReadAll &&
      resourceRequest.requesterId !== viewer.requesterId
    ) {
      throw new ForbiddenException(
        'You do not have permission to view this resource request',
      );
    }

    return classToPlain(resourceRequest) as any;
  }

  async listResourceRequests(
    page: number = 1,
    limit: number = 10,
    projectId?: string,
    status?: string,
    viewer?: { requesterId: string; canReadAll: boolean },
  ) {
    const where: any = {};

    if (viewer && !viewer.canReadAll) {
      where.requesterId = viewer.requesterId;
    }

    if (projectId) {
      where.projectId = projectId;
    }

    if (status) {
      where.status = status;
    }

    const [resourceRequests, total] = await this.prisma.$transaction([
      this.prisma.resourceRequest.findMany({
        where,
        include: {
          project: true,
          resourceRequestSkills: {
            include: { skill: true },
          },
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.resourceRequest.count({ where }),
    ]);

    return {
      data: classToPlain(resourceRequests) as any[],
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    };
  }

  async updateResourceRequest(
    id: string,
    data: UpdateResourceRequestDto,
    actor: AuthenticatedUser,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.resourceRequest.findUnique({
        where: { id },
      });

      if (!existing) {
        throw new NotFoundException('Resource request not found');
      }

      const updated = await tx.resourceRequest.update({
        where: { id },
        data: {
        ...(data.title !== undefined && { title: data.title }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.headcount !== undefined && { headcount: data.headcount }),
        ...(data.allocationPercentage !== undefined && {
          allocationPercentage: data.allocationPercentage,
        }),
        ...(data.dateRangeStart !== undefined && {
          dateRangeStart: data.dateRangeStart,
        }),
        ...(data.dateRangeEnd !== undefined && { dateRangeEnd: data.dateRangeEnd }),
        ...(data.workMode !== undefined && { workMode: data.workMode }),
        ...(data.location !== undefined && { location: data.location }),
        ...(data.shift !== undefined && { shift: data.shift }),
        ...(data.priority !== undefined && { priority: data.priority }),
        ...(data.billingStatus !== undefined && { billingStatus: data.billingStatus }),
        ...(data.businessJustification !== undefined && {
          businessJustification: data.businessJustification,
        }),
        ...(data.expectedFulfillmentDate !== undefined && {
          expectedFulfillmentDate: data.expectedFulfillmentDate,
        }),
        ...(data.experienceRange !== undefined && {
          experienceRange: data.experienceRange,
        }),
        ...(data.mandatoryCertificationName !== undefined && {
          mandatoryCertificationName: data.mandatoryCertificationName,
        }),
        ...(data.requiredDomain !== undefined && {
          requiredDomain: data.requiredDomain,
        }),
        ...(data.preferredDomains !== undefined && {
          preferredDomains: data.preferredDomains,
        }),
        ...(data.interviewRequired !== undefined && {
          interviewRequired: data.interviewRequired,
          interviewStatus:
            data.interviewRequired &&
            existing.interviewStatus === InterviewStatus.NOT_REQUIRED
              ? InterviewStatus.PENDING
              : data.interviewRequired
                ? existing.interviewStatus
                : InterviewStatus.NOT_REQUIRED,
          ...(!data.interviewRequired && {
            interviewScheduledAt: null,
            interviewOutcome: null,
          }),
        }),
      },
      });

      await tx.auditLog.create({
        data: buildAuditRecord({
          entityType: 'RESOURCE_REQUEST',
          entityId: id,
          action: 'UPDATE',
          actorId: actor.id,
          actorDisplayName: actor.displayName,
          before: existing,
          after: updated,
          justification: data.businessJustification ?? null,
        }),
      });

      return classToPlain(updated) as any;
    });
  }

  async updateInterview(
    id: string,
    data: UpdateResourceRequestInterviewDto,
    actor: AuthenticatedUser,
  ) {
    if (!actor.permissions.includes('requests.manage')) {
      throw new ForbiddenException(
        'Permission "requests.manage" is required to update interview status',
      );
    }

    const status = data.status;
    const scheduledAt = data.scheduledAt;
    const outcome = data.outcome?.trim() || null;

    if (status === InterviewStatus.SCHEDULED && !scheduledAt) {
      throw new BadRequestException(
        'scheduledAt is required when interview status is SCHEDULED',
      );
    }
    if (status !== InterviewStatus.SCHEDULED && scheduledAt) {
      throw new BadRequestException(
        'scheduledAt can only be provided when interview status is SCHEDULED',
      );
    }
    if (
      (status === InterviewStatus.PASSED || status === InterviewStatus.FAILED) &&
      !outcome
    ) {
      throw new BadRequestException(
        'outcome is required when an interview is marked as passed or failed',
      );
    }
    if (
      status !== InterviewStatus.PASSED &&
      status !== InterviewStatus.FAILED &&
      outcome
    ) {
      throw new BadRequestException(
        'outcome can only be provided when an interview is passed or failed',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.resourceRequest.findUnique({
        where: { id },
      });
      if (!existing) {
        throw new NotFoundException('Resource request not found');
      }

      const allowedTargets: Record<InterviewStatus, InterviewStatus[]> = {
        [InterviewStatus.NOT_REQUIRED]: [InterviewStatus.PENDING],
        [InterviewStatus.PENDING]: [
          InterviewStatus.SCHEDULED,
          InterviewStatus.PASSED,
          InterviewStatus.FAILED,
        ],
        [InterviewStatus.SCHEDULED]: [
          InterviewStatus.PASSED,
          InterviewStatus.FAILED,
        ],
        [InterviewStatus.PASSED]: [],
        [InterviewStatus.FAILED]: [],
      };

      if (existing.interviewStatus === status) {
        throw new ConflictException(`Interview status is already ${status}`);
      }
      if (!allowedTargets[existing.interviewStatus].includes(status)) {
        throw new BadRequestException(
          `Invalid interview status transition from ${existing.interviewStatus} to ${status}`,
        );
      }

      const updated = await tx.resourceRequest.update({
        where: { id },
        data: {
          interviewRequired: status !== InterviewStatus.NOT_REQUIRED,
          interviewStatus: status,
          interviewScheduledAt:
            status === InterviewStatus.SCHEDULED ? scheduledAt : null,
          interviewOutcome:
            status === InterviewStatus.PASSED || status === InterviewStatus.FAILED
              ? outcome
              : null,
        },
      });

      await tx.auditLog.create({
        data: buildAuditRecord({
          entityType: 'RESOURCE_REQUEST',
          entityId: id,
          action: 'UPDATE_INTERVIEW',
          actorId: actor.id,
          actorDisplayName: actor.displayName,
          before: {
            interviewRequired: existing.interviewRequired,
            interviewStatus: existing.interviewStatus,
            interviewScheduledAt: existing.interviewScheduledAt,
            interviewOutcome: existing.interviewOutcome,
          },
          after: {
            interviewRequired: updated.interviewRequired,
            interviewStatus: updated.interviewStatus,
            interviewScheduledAt: updated.interviewScheduledAt,
            interviewOutcome: updated.interviewOutcome,
          },
          metadata: { resourceRequestId: id },
        }),
      });

      return classToPlain(updated) as any;
    });
  }

  async expireOverdueRequests(actor?: AuthenticatedUser, now = new Date()) {
    const graceDays = getResourceRequestExpiryDays();
    const cutoff = new Date(now.getTime() - graceDays * 24 * 60 * 60 * 1000);
    const eligible = await this.prisma.resourceRequest.findMany({
      where: {
        status: { in: [RequestStatus.SUBMITTED, RequestStatus.APPROVED] },
        OR: [
          { expectedFulfillmentDate: { lte: cutoff } },
          {
            expectedFulfillmentDate: null,
            dateRangeEnd: { lte: cutoff },
          },
        ],
      },
      select: {
        id: true,
        title: true,
        requesterId: true,
        status: true,
        expectedFulfillmentDate: true,
        dateRangeEnd: true,
      },
      orderBy: { id: 'asc' },
    });

    const expiredRequestIds: string[] = [];
    const notificationRows: Prisma.NotificationCreateManyInput[] = [];

    for (const request of eligible) {
      const result = await this.prisma.$transaction(async (tx) => {
        const updatedCount = await tx.resourceRequest.updateMany({
          where: {
            id: request.id,
            status: request.status,
            OR: [
              { expectedFulfillmentDate: { lte: cutoff } },
              {
                expectedFulfillmentDate: null,
                dateRangeEnd: { lte: cutoff },
              },
            ],
          },
          data: { status: RequestStatus.EXPIRED },
        });
        if (updatedCount.count !== 1) return null;

        const history = await tx.approvalHistory.create({
          data: {
            resourceRequestId: request.id,
            previousStatus: request.status,
            newStatus: RequestStatus.EXPIRED,
            action: ApprovalAction.EXPIRE,
            actorId: actor?.id ?? null,
            actorDisplayName: actor?.displayName ?? 'System',
            actorEmail: actor?.email ?? 'system@yuktara.local',
            comment: `Automatically expired after the ${graceDays}-day fulfilment grace period.`,
          },
        });

        await tx.auditLog.create({
          data: buildAuditRecord({
            entityType: 'RESOURCE_REQUEST',
            entityId: request.id,
            action: ApprovalAction.EXPIRE,
            actorId: actor?.id ?? null,
            actorDisplayName: actor?.displayName ?? 'System',
            before: { status: request.status },
            after: { status: RequestStatus.EXPIRED },
            justification: `Expired after ${graceDays} days beyond the fulfilment deadline.`,
            metadata: {
              approvalHistoryId: history.id,
              graceDays,
              cutoff: cutoff.toISOString(),
              expectedFulfillmentDate: request.expectedFulfillmentDate,
              dateRangeEnd: request.dateRangeEnd,
              trigger: actor ? 'MANUAL' : 'AUTOMATIC',
            },
          }),
        });

        const recipientIds = await this.findExpiryRecipientIds(
          tx,
          request,
          actor?.id,
        );
        return { historyId: history.id, recipientIds };
      });

      if (!result) continue;
      expiredRequestIds.push(request.id);
      result.recipientIds.forEach((userId) => {
        notificationRows.push({
          userId,
          type: NotificationType.REQUEST_EXPIRED,
          title: 'Resource request expired',
          message: `"${request.title}" expired after the ${graceDays}-day fulfilment grace period.`,
          resourceRequestId: request.id,
          approvalHistoryId: result.historyId,
        });
      });
    }

    await this.createNotificationsBestEffort(notificationRows);
    return {
      expiredCount: expiredRequestIds.length,
      expiredRequestIds,
      graceDays,
      cutoff: cutoff.toISOString(),
    };
  }

  private async findExpiryRecipientIds(
    tx: Prisma.TransactionClient,
    request: { id: string; requesterId: string | null },
    actorId?: string,
  ) {
    const recipients = new Set<string>();
    if (request.requesterId) {
      const requester = await tx.user.findUnique({
        where: { id: request.requesterId },
        select: { id: true, status: true },
      });
      if (requester?.status === 'ACTIVE') recipients.add(requester.id);
    }

    const approvers = await this.findApproverRecipientIds(tx);
    approvers.forEach((id) => {
      if (id !== actorId) recipients.add(id);
    });
    return Array.from(recipients);
  }

  async updateResourceRequestStatus(
    id: string,
    data: UpdateRequestStatusDto,
    actor: AuthenticatedUser,
  ) {
    const targetStatus = data.status;
    const rejectionReason = data.rejectionReason?.trim();
    const comment = data.comment?.trim();

    if (targetStatus === RequestStatus.REJECTED && !rejectionReason) {
      throw new BadRequestException(
        'A rejection reason of at least 10 characters is required',
      );
    }

    if (targetStatus !== RequestStatus.REJECTED && rejectionReason) {
      throw new BadRequestException(
        'rejectionReason can only be provided when rejecting a request',
      );
    }

    if (targetStatus === RequestStatus.FULFILLED) {
      throw new BadRequestException(
        'Request fulfillment is managed automatically from confirmed allocations',
      );
    }

    const requiredPermission =
      ResourceRequestService.requiredPermissionFor(targetStatus);
    if (!actor.permissions.includes(requiredPermission)) {
      throw new ForbiddenException(
        `Permission "${requiredPermission}" is required to move a request to ${targetStatus}`,
      );
    }

    const result = await this.prisma.$transaction(
      async (tx) => {
        const existing = await tx.resourceRequest.findUnique({
          where: { id },
        });

        if (!existing) {
          throw new NotFoundException('Resource request not found');
        }

        if (existing.status === targetStatus) {
          throw new ConflictException(
            `Resource request is already ${targetStatus}`,
          );
        }

        const allowedTargets =
          ResourceRequestService.allowedTransitions[existing.status] ?? [];
        if (!allowedTargets.includes(targetStatus)) {
          throw new BadRequestException(
            `Invalid status transition from ${existing.status} to ${targetStatus}`,
          );
        }

        const updatedCount = await tx.resourceRequest.updateMany({
          where: { id, status: existing.status },
          data: { status: targetStatus },
        });

        if (updatedCount.count !== 1) {
          throw new ConflictException(
            'Resource request status changed while this action was being processed',
          );
        }

        const action =
          ResourceRequestService.actionByTargetStatus[targetStatus];
        const history = await tx.approvalHistory.create({
          data: {
            resourceRequestId: id,
            previousStatus: existing.status,
            newStatus: targetStatus,
            action,
            actorId: actor.id,
            actorDisplayName: actor.displayName,
            actorEmail: actor.email,
            comment: comment || null,
            rejectionReason: rejectionReason || null,
          },
        });

        const recipientIds = await this.findNotificationRecipientIds(
          tx,
          existing,
          targetStatus,
          actor.id,
        );

        const notificationRows: Prisma.NotificationCreateManyInput[] =
          recipientIds.map((userId) => ({
              userId,
              type: ResourceRequestService.notificationTypeByAction[action],
              title: this.notificationTitle(action),
              message: this.notificationMessage(
                existing,
                targetStatus,
                action,
                rejectionReason,
                comment,
              ),
              resourceRequestId: existing.id,
              approvalHistoryId: history.id,
            }));

        const updated = await tx.resourceRequest.findUnique({
          where: { id },
          include: {
            project: true,
            resourceRequestSkills: { include: { skill: true } },
          },
        });

        await tx.auditLog.create({
          data: buildAuditRecord({
            entityType: 'RESOURCE_REQUEST',
            entityId: id,
            action,
            actorId: actor.id,
            actorDisplayName: actor.displayName,
            before: { status: existing.status },
            after: { status: targetStatus },
            justification: rejectionReason || comment || null,
            metadata: {
              approvalHistoryId: history.id,
              previousStatus: existing.status,
              newStatus: targetStatus,
            },
          }),
        });

        return {
          response: classToPlain({
          ...updated,
          lastApproval: history,
          }) as any,
          notificationRows,
        };
      },
      { maxWait: 5000, timeout: 10000 },
    );
    await this.createNotificationsBestEffort(result.notificationRows);
    return result.response;
  }

  private async createNotificationsBestEffort(
    data: Prisma.NotificationCreateManyInput[],
  ) {
    if (!data.length) return;
    try {
      await this.prisma.notification.createMany({ data, skipDuplicates: true });
    } catch {
      // Core workflow and its audit history are already committed; delivery is best-effort.
    }
  }

  async getApprovalHistory(
    id: string,
    viewer?: { requesterId: string; canReadAll: boolean },
  ) {
    const existing = await this.prisma.resourceRequest.findUnique({
      where: { id },
      select: { id: true, requesterId: true },
    });

    if (!existing) {
      throw new NotFoundException('Resource request not found');
    }
    if (
      viewer &&
      !viewer.canReadAll &&
      existing.requesterId !== viewer.requesterId
    ) {
      throw new ForbiddenException(
        'You do not have permission to view this approval history',
      );
    }

    const history = await this.prisma.approvalHistory.findMany({
      where: { resourceRequestId: id },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        resourceRequestId: true,
        previousStatus: true,
        newStatus: true,
        action: true,
        actorId: true,
        actorDisplayName: true,
        actorEmail: true,
        comment: true,
        rejectionReason: true,
        createdAt: true,
      },
    });

    return history;
  }

  private async findApproverRecipientIds(tx: Prisma.TransactionClient) {
    const approvers = await tx.user.findMany({
      where: {
        status: 'ACTIVE',
        userRoles: {
          some: {
            role: {
              rolePermissions: {
                some: { permission: { key: 'requests.approve' } },
              },
            },
          },
        },
      },
      select: { id: true },
    });

    return approvers.map((approver) => approver.id);
  }

  private async findNotificationRecipientIds(
    tx: Prisma.TransactionClient,
    request: { id: string; requesterId: string | null; title: string },
    targetStatus: RequestStatus,
    actorId: string,
  ) {
    const recipientIds = new Set<string>();

    if (request.requesterId) {
      const requester = await tx.user.findUnique({
        where: { id: request.requesterId },
        select: { id: true, status: true },
      });
      if (requester && requester.status === 'ACTIVE') {
        recipientIds.add(requester.id);
      }
    }

    if (
      targetStatus === RequestStatus.SUBMITTED ||
      targetStatus === RequestStatus.CANCELLED
    ) {
      const approvers = await this.findApproverRecipientIds(tx);
      approvers.forEach((approverId) => {
        if (approverId !== actorId) {
          recipientIds.add(approverId);
        }
      });
    }

    return Array.from(recipientIds);
  }

  private notificationTitle(action: ApprovalAction) {
    const titles: Record<ApprovalAction, string> = {
      [ApprovalAction.SUBMIT]: 'Resource request submitted',
      [ApprovalAction.APPROVE]: 'Resource request approved',
      [ApprovalAction.REJECT]: 'Resource request rejected',
      [ApprovalAction.RETURN_FOR_EDIT]: 'Resource request returned for edits',
      [ApprovalAction.CANCEL]: 'Resource request cancelled',
      [ApprovalAction.FULFILL]: 'Resource request fulfilled',
      [ApprovalAction.EXPIRE]: 'Resource request expired',
    };
    return titles[action];
  }

  private notificationMessage(
    request: { title: string },
    targetStatus: RequestStatus,
    action: ApprovalAction,
    rejectionReason?: string,
    comment?: string,
  ) {
    const base = `"${request.title}" is now ${targetStatus}.`;
    if (action === ApprovalAction.REJECT && rejectionReason) {
      return `${base} Reason: ${rejectionReason}`;
    }
    if (comment) {
      return `${base} ${comment}`;
    }
    return base;
  }

  async addMandatorySkill(
    id: string,
    body: { skillId: string; mandatory: boolean; minimumProficiency: number },
    actor?: { id: string; displayName?: string },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const resourceRequest = await tx.resourceRequest.findUnique({
        where: { id },
      });

      if (!resourceRequest) {
        throw new NotFoundException('Resource request not found');
      }

      const resourceRequestSkill = await tx.resourceRequestSkill.create({
        data: {
          resourceRequestId: id,
          skillId: body.skillId,
          mandatory: body.mandatory,
          minimumProficiency: body.minimumProficiency,
        },
      });

      await tx.auditLog.create({
        data: buildAuditRecord({
          entityType: 'RESOURCE_REQUEST_SKILL',
          entityId: resourceRequestSkill.id,
          action: 'CREATE',
          actorId: actor?.id ?? null,
          actorDisplayName: actor?.displayName ?? null,
          after: resourceRequestSkill,
          metadata: { resourceRequestId: id },
        }),
      });

      return classToPlain(resourceRequestSkill) as any;
    });
  }

  async updateRequestSkill(
    id: string,
    skillId: string,
    body: { minimumProficiency?: number; mandatory?: boolean },
    actor?: { id: string; displayName?: string },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const resourceRequestSkill = await tx.resourceRequestSkill.findFirst({
        where: {
          resourceRequestId: id,
          skillId,
        },
      });

      if (!resourceRequestSkill) {
        throw new NotFoundException('Resource request skill not found');
      }

      const updated = await tx.resourceRequestSkill.update({
        where: { id: resourceRequestSkill.id },
        data: {
          ...(body.minimumProficiency !== undefined && {
            minimumProficiency: body.minimumProficiency,
          }),
          ...(body.mandatory !== undefined && { mandatory: body.mandatory }),
        },
      });

      await tx.auditLog.create({
        data: buildAuditRecord({
          entityType: 'RESOURCE_REQUEST_SKILL',
          entityId: resourceRequestSkill.id,
          action: 'UPDATE',
          actorId: actor?.id ?? null,
          actorDisplayName: actor?.displayName ?? null,
          before: resourceRequestSkill,
          after: updated,
          metadata: { resourceRequestId: id },
        }),
      });

      return classToPlain(updated) as any;
    });
  }

  async removeRequestSkill(
    id: string,
    skillId: string,
    mandatory: boolean,
    actor?: { id: string; displayName?: string },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const resourceRequestSkill = await tx.resourceRequestSkill.findFirst({
        where: {
          resourceRequestId: id,
          skillId,
          mandatory,
        },
      });

      if (!resourceRequestSkill) {
        throw new NotFoundException('Resource request skill not found');
      }

      await tx.resourceRequestSkill.delete({
        where: { id: resourceRequestSkill.id },
      });

      await tx.auditLog.create({
        data: buildAuditRecord({
          entityType: 'RESOURCE_REQUEST_SKILL',
          entityId: resourceRequestSkill.id,
          action: 'DELETE',
          actorId: actor?.id ?? null,
          actorDisplayName: actor?.displayName ?? null,
          before: resourceRequestSkill,
          metadata: { resourceRequestId: id },
        }),
      });

      return { success: true };
    });
  }
}
