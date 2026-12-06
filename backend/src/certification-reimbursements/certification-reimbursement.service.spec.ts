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
  CertificationReimbursementStatus,
  NotificationType,
  Prisma,
} from '@prisma/client';
import { AuthenticatedUser } from '../auth/auth.types';
import { CertificationReimbursementService } from './certification-reimbursement.service';

const employeeActor: AuthenticatedUser = {
  id: 'employee-user',
  email: 'employee@example.test',
  displayName: 'Employee',
  employeeId: 'employee-1',
  roles: ['EMPLOYEE'],
  permissions: ['reimbursements.create', 'reimbursements.read'],
};

const reviewerActor: AuthenticatedUser = {
  id: 'reviewer-user',
  email: 'reviewer@example.test',
  displayName: 'L&D Reviewer',
  employeeId: 'employee-2',
  roles: ['LEARNING_AND_DEVELOPMENT'],
  permissions: [
    'reimbursements.read',
    'reimbursements.review',
    'reimbursements.mark-paid',
  ],
};

const reimbursement = (
  status: CertificationReimbursementStatus = CertificationReimbursementStatus.DRAFT,
  overrides: Record<string, unknown> = {},
) => ({
  id: 'reimbursement-1',
  employeeId: 'employee-1',
  certificationName: 'AWS Solutions Architect',
  certificationProvider: 'Amazon Web Services',
  certificationDate: new Date('2026-06-15T00:00:00.000Z'),
  requestedAmount: new Prisma.Decimal(1250.5),
  currency: 'INR',
  justification: 'Required certification for cloud architecture work.',
  status,
  reviewerId: null,
  reviewRemarks: null,
  submittedDate:
    status === CertificationReimbursementStatus.DRAFT
      ? null
      : new Date('2026-06-16T00:00:00.000Z'),
  reviewedDate: null,
  createdAt: new Date('2026-06-15T00:00:00.000Z'),
  updatedAt: new Date('2026-06-15T00:00:00.000Z'),
  employee: {
    id: 'employee-1',
    employeeNumber: 'EMP-001',
    firstName: 'Alex',
    lastName: 'Employee',
    email: 'employee@example.test',
    user: { id: 'employee-user' },
  },
  reviewer: null,
  ...overrides,
});

const createHarness = (
  existing = reimbursement(),
) => {
  const tx = {
    employee: {
      findUnique: jest.fn().mockResolvedValue({ id: 'employee-1' }),
    },
    certificationReimbursement: {
      findFirst: jest.fn().mockResolvedValue(existing),
      findUnique: jest.fn().mockResolvedValue(existing),
      create: jest.fn().mockResolvedValue(existing),
      update: jest.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
        ...existing,
        ...data,
      })),
      findMany: jest.fn().mockResolvedValue([existing]),
      count: jest.fn().mockResolvedValue(1),
    },
    auditLog: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
    notification: { create: jest.fn().mockResolvedValue({ id: 'notification-1' }) },
  };
  const prisma = {
    $transaction: jest.fn(async (callback: (client: typeof tx) => unknown) => callback(tx)),
    certificationReimbursement: {
      findMany: jest.fn().mockResolvedValue([existing]),
      count: jest.fn().mockResolvedValue(1),
    },
  };
  return {
    service: new CertificationReimbursementService(prisma as never),
    tx,
  };
};

describe('CertificationReimbursementService', () => {
  it('creates a draft request and writes an audit record', async () => {
    const { service, tx } = createHarness();

    const result = await service.create(
      {
        certificationName: 'AWS Solutions Architect',
        certificationProvider: 'Amazon Web Services',
        certificationDate: '2026-06-15',
        requestedAmount: 1250.5,
        currency: 'INR',
        justification: 'Required certification for cloud architecture work.',
      },
      employeeActor,
    );

    expect(result.id).toBe('reimbursement-1');
    expect(tx.certificationReimbursement.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          employeeId: 'employee-1',
          status: CertificationReimbursementStatus.DRAFT,
        }),
      }),
    );
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        entityType: 'CERTIFICATION_REIMBURSEMENT',
        action: 'CREATE',
      }),
    });
  });

  it('submits an owned draft and records the transition', async () => {
    const { service, tx } = createHarness();

    await service.submit('reimbursement-1', employeeActor);

    expect(tx.certificationReimbursement.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: CertificationReimbursementStatus.SUBMITTED,
          submittedDate: expect.any(Date),
        }),
      }),
    );
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'SUBMIT' }),
    });
  });

  it('does not allow an employee to update another employee request', async () => {
    const { service, tx } = createHarness();
    tx.certificationReimbursement.findFirst.mockResolvedValue(null);

    await expect(
      service.updateDraft(
        'reimbursement-1',
        { certificationName: 'Changed certification' },
        employeeActor,
      ),
    ).rejects.toThrow('Reimbursement request not found');
  });

  it('rejects invalid workflow transitions', async () => {
    const { service } = createHarness(
      reimbursement(CertificationReimbursementStatus.APPROVED),
    );

    await expect(
      service.submit('reimbursement-1', employeeActor),
    ).rejects.toThrow('Only draft reimbursement requests can be submitted');
  });

  it('allows L&D to approve a submitted request and notifies the employee', async () => {
    const { service, tx } = createHarness(
      reimbursement(CertificationReimbursementStatus.SUBMITTED),
    );

    await service.approve(
      'reimbursement-1',
      { reviewRemarks: 'Approved within policy.' },
      reviewerActor,
    );

    expect(tx.certificationReimbursement.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: CertificationReimbursementStatus.APPROVED,
          reviewerId: 'reviewer-user',
          reviewedDate: expect.any(Date),
        }),
      }),
    );
    expect(tx.notification.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'employee-user',
        type: NotificationType.REIMBURSEMENT_APPROVED,
      }),
    });
  });

  it('allows L&D to reject a submitted request and records remarks', async () => {
    const { service, tx } = createHarness(
      reimbursement(CertificationReimbursementStatus.SUBMITTED),
    );

    await service.reject(
      'reimbursement-1',
      { reviewRemarks: 'The certification is not eligible.' },
      reviewerActor,
    );

    expect(tx.certificationReimbursement.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: CertificationReimbursementStatus.REJECTED,
          reviewRemarks: 'The certification is not eligible.',
        }),
      }),
    );
    expect(tx.notification.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        type: NotificationType.REIMBURSEMENT_REJECTED,
      }),
    });
  });

  it('prevents an employee from reviewing their own request', async () => {
    const { service } = createHarness(
      reimbursement(CertificationReimbursementStatus.SUBMITTED),
    );
    const selfReviewer = {
      ...reviewerActor,
      employeeId: 'employee-1',
    };

    await expect(
      service.approve(
        'reimbursement-1',
        { reviewRemarks: 'Self approval.' },
        selfReviewer,
      ),
    ).rejects.toThrow('Employees cannot review their own reimbursement requests');
  });

  it('only allows approved requests to be marked as paid', async () => {
    const { service } = createHarness(
      reimbursement(CertificationReimbursementStatus.SUBMITTED),
    );

    await expect(
      service.markPaid('reimbursement-1', reviewerActor),
    ).rejects.toThrow('Only approved reimbursement requests can be marked as paid');
  });

  it('marks an approved request as paid and notifies the employee', async () => {
    const { service, tx } = createHarness(
      reimbursement(CertificationReimbursementStatus.APPROVED),
    );

    await service.markPaid('reimbursement-1', reviewerActor);

    expect(tx.certificationReimbursement.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: CertificationReimbursementStatus.PAID,
        }),
      }),
    );
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'MARK_PAID' }),
    });
    expect(tx.notification.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        type: NotificationType.REIMBURSEMENT_PAID,
      }),
    });
  });
});
