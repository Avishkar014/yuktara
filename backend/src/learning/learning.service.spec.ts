jest.mock('@nestjs/common', () => ({
  Injectable: () => (target: unknown) => target,
  BadRequestException: class BadRequestException extends Error {},
  ConflictException: class ConflictException extends Error {},
  ForbiddenException: class ForbiddenException extends Error {},
  NotFoundException: class NotFoundException extends Error {},
}));
jest.mock('../prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  LearningRecommendationStatus,
  NotificationType,
  SkillGapSeverity,
} from '@prisma/client';
import { AuthenticatedUser } from '../auth/auth.types';
import { LearningService } from './learning.service';

const now = new Date('2026-12-06T10:00:00.000Z');

const recommendation = (
  overrides: Partial<{
    employeeId: string;
    status: LearningRecommendationStatus;
    progressPercentage: number;
  }> = {},
) => ({
  id: 'recommendation-1',
  employeeId: overrides.employeeId ?? 'employee-1',
  skillId: 'skill-typescript',
  currentProficiency: 2,
  targetProficiency: 4,
  recommendedActivity: 'Advanced TypeScript workshop',
  provider: 'Internal Academy',
  resourceUrl: null,
  estimatedHours: 12,
  priority: 1,
  progressPercentage: overrides.progressPercentage ?? 25,
  status: overrides.status ?? LearningRecommendationStatus.IN_PROGRESS,
  targetCompletionDate: null,
  gapSeverity: SkillGapSeverity.HIGH,
  gapExplanation: 'TypeScript is required at proficiency 4 by Digital Harbor.',
  sourceResourceRequestId: 'request-1',
  assignedById: 'ld-user-1',
  createdAt: now,
  updatedAt: now,
  employee: {
    id: overrides.employeeId ?? 'employee-1',
    employeeNumber: 'E1001',
    firstName: 'Asha',
    lastName: 'Rao',
    email: 'asha@example.test',
    user: { id: 'employee-user-1' },
  },
  skill: { id: 'skill-typescript', name: 'TypeScript', category: 'Programming' },
  assignedBy: {
    id: 'ld-user-1',
    displayName: 'L&D Manager',
    email: 'ld@example.test',
  },
  sourceResourceRequest: {
    id: 'request-1',
    title: 'Senior Backend Engineer',
    project: { id: 'project-1', name: 'Digital Harbor' },
  },
});

const learningActor: AuthenticatedUser = {
  id: 'ld-user-1',
  email: 'ld@example.test',
  displayName: 'L&D Manager',
  employeeId: null,
  roles: ['LEARNING_AND_DEVELOPMENT'],
  permissions: [
    'learning.recommendations.read',
    'learning.recommendations.manage',
  ],
};

const employeeActor: AuthenticatedUser = {
  id: 'employee-user-1',
  email: 'asha@example.test',
  displayName: 'Asha Rao',
  employeeId: 'employee-1',
  roles: ['EMPLOYEE'],
  permissions: ['learning.recommendations.update-own'],
};

describe('LearningService', () => {
  const createDto = {
    employeeId: 'employee-1',
    skillId: 'skill-typescript',
    currentProficiency: 2,
    targetProficiency: 4,
    recommendedActivity: 'Advanced TypeScript workshop',
    provider: 'Internal Academy',
    estimatedHours: 12,
    priority: 1,
    gapSeverity: SkillGapSeverity.MEDIUM,
    gapExplanation: 'TypeScript is required at proficiency 4 by Digital Harbor.',
    sourceResourceRequestId: 'request-1',
  };

  it('requires L&D management permission to assign recommendations', async () => {
    const service = new LearningService({} as never);

    await expect(
      service.create(createDto, {
        ...employeeActor,
        permissions: [],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('prevents duplicate active recommendations for the same employee and skill', async () => {
    const tx = {
      employee: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'employee-1',
          skills: [{ proficiencyLevel: 2 }],
        }),
      },
      skill: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'skill-typescript',
          name: 'TypeScript',
        }),
      },
      learningRecommendation: {
        findFirst: jest.fn().mockResolvedValue({ id: 'existing' }),
        create: jest.fn(),
      },
      auditLog: { create: jest.fn() },
      notification: { create: jest.fn() },
    };
    const service = new LearningService({
      $transaction: jest.fn(async (callback) => callback(tx)),
    } as never);

    await expect(service.create(createDto, learningActor)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(tx.learningRecommendation.create).not.toHaveBeenCalled();
  });

  it('rejects a client severity that does not match the proficiency gap', async () => {
    const tx = {
      employee: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'employee-1',
          skills: [{ proficiencyLevel: 2 }],
        }),
      },
      skill: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'skill-typescript',
          name: 'TypeScript',
        }),
      },
      learningRecommendation: {
        findFirst: jest.fn(),
        create: jest.fn(),
      },
      auditLog: { create: jest.fn() },
      notification: { create: jest.fn() },
    };
    const service = new LearningService({
      $transaction: jest.fn(async (callback) => callback(tx)),
    } as never);

    await expect(
      service.create(
        { ...createDto, gapSeverity: SkillGapSeverity.HIGH },
        learningActor,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.learningRecommendation.findFirst).not.toHaveBeenCalled();
    expect(tx.learningRecommendation.create).not.toHaveBeenCalled();
  });

  it('rejects invalid recommendation status transitions', async () => {
    const tx = {
      learningRecommendation: {
        findFirst: jest.fn().mockResolvedValue(
          recommendation({ status: LearningRecommendationStatus.COMPLETED }),
        ),
        update: jest.fn(),
      },
      auditLog: { create: jest.fn() },
      notification: { create: jest.fn() },
    };
    const service = new LearningService({
      $transaction: jest.fn(async (callback) => callback(tx)),
    } as never);

    await expect(
      service.updateStatus(
        'recommendation-1',
        { status: LearningRecommendationStatus.ACCEPTED },
        employeeActor,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.learningRecommendation.update).not.toHaveBeenCalled();
  });

  it('enforces recommendation ownership', async () => {
    const tx = {
      learningRecommendation: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    const service = new LearningService({
      $transaction: jest.fn(async (callback) => callback(tx)),
    } as never);

    await expect(
      service.updateStatus(
        'recommendation-1',
        { status: LearningRecommendationStatus.COMPLETED, progressPercentage: 100 },
        { ...employeeActor, employeeId: 'employee-2' },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('records audit and notifications for a valid status update', async () => {
    const existing = recommendation({
      status: LearningRecommendationStatus.IN_PROGRESS,
      progressPercentage: 60,
    });
    const updated = recommendation({
      status: LearningRecommendationStatus.COMPLETED,
      progressPercentage: 100,
    });
    const tx = {
      learningRecommendation: {
        findFirst: jest.fn().mockResolvedValue(existing),
        update: jest.fn().mockResolvedValue(updated),
      },
      auditLog: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
      notification: { create: jest.fn().mockResolvedValue({ id: 'notification-1' }) },
    };
    const service = new LearningService({
      $transaction: jest.fn(async (callback) => callback(tx)),
    } as never);

    const result = await service.updateStatus(
      'recommendation-1',
      { status: LearningRecommendationStatus.COMPLETED, progressPercentage: 100 },
      employeeActor,
    );

    expect(result.status).toBe(LearningRecommendationStatus.COMPLETED);
    expect(result.progressPercentage).toBe(100);
    expect(tx.auditLog.create).toHaveBeenCalledTimes(1);
    expect(tx.notification.create).toHaveBeenCalledTimes(2);
    expect(tx.notification.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          type: NotificationType.LEARNING_RECOMMENDATION_STATUS_UPDATED,
          learningRecommendationId: 'recommendation-1',
        }),
      }),
    );
  });

  it('allows an in-progress recommendation to update progress without changing status', async () => {
    const existing = recommendation({
      status: LearningRecommendationStatus.IN_PROGRESS,
      progressPercentage: 25,
    });
    const updated = recommendation({
      status: LearningRecommendationStatus.IN_PROGRESS,
      progressPercentage: 60,
    });
    const tx = {
      learningRecommendation: {
        findFirst: jest.fn().mockResolvedValue(existing),
        update: jest.fn().mockResolvedValue(updated),
      },
      auditLog: { create: jest.fn() },
      notification: { create: jest.fn() },
    };
    const service = new LearningService({
      $transaction: jest.fn(async (callback) => callback(tx)),
    } as never);

    const result = await service.updateStatus(
      'recommendation-1',
      {
        status: LearningRecommendationStatus.IN_PROGRESS,
        progressPercentage: 60,
      },
      employeeActor,
    );

    expect(result.progressPercentage).toBe(60);
    expect(tx.learningRecommendation.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: LearningRecommendationStatus.IN_PROGRESS,
          progressPercentage: 60,
        }),
      }),
    );
  });
});
