import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  LearningRecommendationStatus,
  NotificationType,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedUser } from '../auth/auth.types';
import { buildAuditRecord } from '../audit/audit-record';
import {
  CreateLearningRecommendationDto,
  LearningRecommendationListQueryDto,
  UpdateLearningRecommendationStatusDto,
} from './learning.dto';

const recommendationInclude = {
  employee: {
    select: {
      id: true,
      employeeNumber: true,
      firstName: true,
      lastName: true,
      email: true,
      user: { select: { id: true } },
    },
  },
  skill: {
    select: { id: true, name: true, category: true },
  },
  assignedBy: {
    select: { id: true, displayName: true, email: true },
  },
  sourceResourceRequest: {
    select: {
      id: true,
      title: true,
      project: { select: { id: true, name: true } },
    },
  },
} satisfies Prisma.LearningRecommendationInclude;

type RecommendationRecord = Prisma.LearningRecommendationGetPayload<{
  include: typeof recommendationInclude;
}>;

const transitions: Record<
  LearningRecommendationStatus,
  LearningRecommendationStatus[]
> = {
  RECOMMENDED: [
    LearningRecommendationStatus.ACCEPTED,
    LearningRecommendationStatus.DISMISSED,
  ],
  ACCEPTED: [
    LearningRecommendationStatus.IN_PROGRESS,
    LearningRecommendationStatus.DISMISSED,
  ],
  IN_PROGRESS: [
    LearningRecommendationStatus.COMPLETED,
    LearningRecommendationStatus.DISMISSED,
  ],
  COMPLETED: [],
  DISMISSED: [],
};

@Injectable()
export class LearningService {
  constructor(private readonly prisma: PrismaService) {}

  private isLearningRole(actor: AuthenticatedUser) {
    return actor.roles.some((role) =>
      ['LEARNING_AND_DEVELOPMENT', 'LEARNING_DEVELOPMENT', 'ADMIN'].includes(
        role,
      ),
    );
  }

  private canManage(actor: AuthenticatedUser) {
    return (
      actor.permissions.includes('learning.recommendations.manage') &&
      this.isLearningRole(actor)
    );
  }

  private canReadAll(actor: AuthenticatedUser) {
    return (
      actor.permissions.includes('learning.recommendations.read') &&
      this.isLearningRole(actor)
    );
  }

  private requireOwnEmployeeId(actor: AuthenticatedUser) {
    if (!actor.employeeId) {
      throw new ForbiddenException(
        'No employee profile is linked to your account',
      );
    }
    return actor.employeeId;
  }

  private mapResponse(record: RecommendationRecord) {
    return {
      id: record.id,
      employeeId: record.employeeId,
      skillId: record.skillId,
      currentProficiency: record.currentProficiency,
      targetProficiency: record.targetProficiency,
      recommendedActivity: record.recommendedActivity,
      provider: record.provider,
      resourceUrl: record.resourceUrl,
      estimatedHours: record.estimatedHours,
      priority: record.priority,
      progressPercentage: record.progressPercentage,
      status: record.status,
      targetCompletionDate:
        record.targetCompletionDate?.toISOString() ?? null,
      gapSeverity: record.gapSeverity,
      gapExplanation: record.gapExplanation,
      sourceResourceRequestId: record.sourceResourceRequestId,
      assignedById: record.assignedById,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
      employee: {
        id: record.employee.id,
        employeeNumber: record.employee.employeeNumber,
        firstName: record.employee.firstName,
        lastName: record.employee.lastName,
        email: record.employee.email,
      },
      skill: record.skill,
      assignedBy: record.assignedBy,
      sourceResourceRequest: record.sourceResourceRequest,
    };
  }

  private auditValue(record: RecommendationRecord) {
    return {
      employeeId: record.employeeId,
      skillId: record.skillId,
      currentProficiency: record.currentProficiency,
      targetProficiency: record.targetProficiency,
      recommendedActivity: record.recommendedActivity,
      provider: record.provider,
      resourceUrl: record.resourceUrl,
      estimatedHours: record.estimatedHours,
      priority: record.priority,
      progressPercentage: record.progressPercentage,
      status: record.status,
      targetCompletionDate:
        record.targetCompletionDate?.toISOString() ?? null,
      gapSeverity: record.gapSeverity,
      gapExplanation: record.gapExplanation,
      sourceResourceRequestId: record.sourceResourceRequestId,
      assignedById: record.assignedById,
    };
  }

  async create(
    data: CreateLearningRecommendationDto,
    actor: AuthenticatedUser,
  ) {
    if (!this.canManage(actor)) {
      throw new ForbiddenException(
        'Learning & Development recommendation permission is required',
      );
    }
    if (data.targetProficiency <= data.currentProficiency) {
      throw new BadRequestException(
        'Target proficiency must be greater than current proficiency',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const [employee, skill] = await Promise.all([
        tx.employee.findUnique({
          where: { id: data.employeeId },
          select: {
            id: true,
            skills: {
              where: { skillId: data.skillId },
              select: { proficiencyLevel: true },
            },
          },
        }),
        tx.skill.findUnique({ where: { id: data.skillId } }),
      ]);
      if (!employee) throw new NotFoundException('Employee not found');
      if (!skill) throw new NotFoundException('Skill not found');

      const currentProficiency = employee.skills[0]?.proficiencyLevel ?? 0;
      if (currentProficiency !== data.currentProficiency) {
        throw new ConflictException(
          `Current proficiency is ${currentProficiency}; refresh the skill-gap analysis before assigning`,
        );
      }
      const calculatedSeverity =
        currentProficiency === 0 || data.targetProficiency - currentProficiency >= 3
          ? 'HIGH'
          : data.targetProficiency - currentProficiency === 2
            ? 'MEDIUM'
            : 'LOW';
      if (data.gapSeverity !== calculatedSeverity) {
        throw new BadRequestException(
          `Gap severity is ${calculatedSeverity}; refresh the skill-gap analysis before assigning`,
        );
      }

      const duplicate = await tx.learningRecommendation.findFirst({
        where: {
          employeeId: data.employeeId,
          skillId: data.skillId,
          status: {
            in: [
              LearningRecommendationStatus.RECOMMENDED,
              LearningRecommendationStatus.ACCEPTED,
              LearningRecommendationStatus.IN_PROGRESS,
            ],
          },
        },
      });
      if (duplicate) {
        throw new ConflictException(
          'An active learning recommendation already exists for this employee and skill',
        );
      }

      let created: RecommendationRecord;
      try {
        created = await tx.learningRecommendation.create({
          data: {
            employeeId: data.employeeId,
            skillId: data.skillId,
            currentProficiency,
            targetProficiency: data.targetProficiency,
            recommendedActivity: data.recommendedActivity,
            provider: data.provider,
            resourceUrl: data.resourceUrl ?? null,
            estimatedHours: data.estimatedHours,
            priority: data.priority,
            status: LearningRecommendationStatus.RECOMMENDED,
            targetCompletionDate: data.targetCompletionDate
              ? new Date(data.targetCompletionDate)
              : null,
            gapSeverity: data.gapSeverity,
            gapExplanation: data.gapExplanation,
            sourceResourceRequestId: data.sourceResourceRequestId ?? null,
            assignedById: actor.id,
          },
          include: recommendationInclude,
        });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          throw new ConflictException(
            'An active learning recommendation already exists for this employee and skill',
          );
        }
        throw error;
      }

      await tx.auditLog.create({
        data: buildAuditRecord({
          entityType: 'LEARNING_RECOMMENDATION',
          entityId: created.id,
          action: 'CREATE',
          actorId: actor.id,
          actorDisplayName: actor.displayName,
          after: this.auditValue(created),
        }),
      });

      const employeeUserId = created.employee.user?.id;
      if (employeeUserId) {
        await tx.notification.create({
          data: {
            userId: employeeUserId,
            type: NotificationType.LEARNING_RECOMMENDATION_CREATED,
            title: 'Learning recommendation assigned',
            message: `${created.skill.name}: ${created.recommendedActivity}`,
            learningRecommendationId: created.id,
          },
        });
      }

      return this.mapResponse(created);
    });
  }

  async list(
    actor: AuthenticatedUser,
    query: LearningRecommendationListQueryDto,
  ) {
    if (!this.canReadAll(actor)) {
      throw new ForbiddenException(
        'Learning & Development recommendation permission is required',
      );
    }
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 20));
    const where: Prisma.LearningRecommendationWhereInput = {
      ...(query.employeeId ? { employeeId: query.employeeId } : {}),
      ...(query.skillId ? { skillId: query.skillId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.severity ? { gapSeverity: query.severity } : {}),
      ...(query.resourceRequestId
        ? { sourceResourceRequestId: query.resourceRequestId }
        : {}),
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.learningRecommendation.findMany({
        where,
        include: recommendationInclude,
        orderBy: [{ priority: 'asc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.learningRecommendation.count({ where }),
    ]);
    return {
      data: data.map((record) => this.mapResponse(record)),
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    };
  }

  async listOwn(
    actor: AuthenticatedUser,
    query: LearningRecommendationListQueryDto,
  ) {
    const employeeId = this.requireOwnEmployeeId(actor);
    const where: Prisma.LearningRecommendationWhereInput = {
      employeeId,
      ...(query.status ? { status: query.status } : {}),
    };
    const data = await this.prisma.learningRecommendation.findMany({
      where,
      include: recommendationInclude,
      orderBy: { createdAt: 'desc' },
    });
    return { data: data.map((record) => this.mapResponse(record)) };
  }

  async get(id: string, actor: AuthenticatedUser) {
    const record = await this.prisma.learningRecommendation.findUnique({
      where: { id },
      include: recommendationInclude,
    });
    if (!record) throw new NotFoundException('Learning recommendation not found');
    if (
      record.employeeId !== actor.employeeId &&
      !this.canReadAll(actor)
    ) {
      throw new ForbiddenException(
        'You are not authorized to view this learning recommendation',
      );
    }
    return this.mapResponse(record);
  }

  async updateStatus(
    id: string,
    data: UpdateLearningRecommendationStatusDto,
    actor: AuthenticatedUser,
  ) {
    if (!actor.permissions.includes('learning.recommendations.update-own')) {
      throw new ForbiddenException(
        'Permission "learning.recommendations.update-own" is required',
      );
    }
    const employeeId = this.requireOwnEmployeeId(actor);

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.learningRecommendation.findFirst({
        where: { id, employeeId },
        include: recommendationInclude,
      });
      if (!existing) {
        throw new NotFoundException('Learning recommendation not found');
      }
      const isProgressOnlyUpdate =
        existing.status === LearningRecommendationStatus.IN_PROGRESS &&
        data.status === LearningRecommendationStatus.IN_PROGRESS &&
        data.progressPercentage !== undefined;
      if (
        !transitions[existing.status].includes(data.status) &&
        !isProgressOnlyUpdate
      ) {
        throw new ConflictException(
          `Learning recommendation cannot move from ${existing.status} to ${data.status}`,
        );
      }

      let progressPercentage = existing.progressPercentage;
      if (data.progressPercentage !== undefined) {
        progressPercentage = data.progressPercentage;
      }
      if (data.status === LearningRecommendationStatus.COMPLETED) {
        progressPercentage = 100;
      }
      if (
        data.status === LearningRecommendationStatus.IN_PROGRESS &&
        progressPercentage === 0
      ) {
        progressPercentage = 1;
      }
      if (
        data.status === LearningRecommendationStatus.ACCEPTED ||
        data.status === LearningRecommendationStatus.DISMISSED
      ) {
        progressPercentage = existing.progressPercentage;
      }

      const updated = await tx.learningRecommendation.update({
        where: { id },
        data: {
          status: data.status,
          progressPercentage,
        },
        include: recommendationInclude,
      });

      await tx.auditLog.create({
        data: buildAuditRecord({
          entityType: 'LEARNING_RECOMMENDATION',
          entityId: id,
          action: 'STATUS_UPDATE',
          actorId: actor.id,
          actorDisplayName: actor.displayName,
          before: this.auditValue(existing),
          after: this.auditValue(updated),
          metadata: {
            previousStatus: existing.status,
            newStatus: updated.status,
          },
        }),
      });

      const recipients = new Set<string>();
      if (existing.employee.user?.id) recipients.add(existing.employee.user.id);
      if (
        existing.assignedBy.id !== actor.id &&
        existing.assignedBy.id !== existing.employee.user?.id
      ) {
        recipients.add(existing.assignedBy.id);
      }
      for (const userId of recipients) {
        await tx.notification.create({
          data: {
            userId,
            type: NotificationType.LEARNING_RECOMMENDATION_STATUS_UPDATED,
            title: 'Learning recommendation updated',
            message: `${existing.skill.name} is now ${updated.status} (${updated.progressPercentage}% complete).`,
            learningRecommendationId: updated.id,
          },
        });
      }

      return this.mapResponse(updated);
    });
  }
}
