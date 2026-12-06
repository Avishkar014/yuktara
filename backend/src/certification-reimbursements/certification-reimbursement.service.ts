import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CertificationReimbursementStatus,
  NotificationType,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedUser } from '../auth/auth.types';
import { buildAuditRecord } from '../audit/audit-record';
import {
  CreateCertificationReimbursementDto,
  UpdateCertificationReimbursementDto,
} from './create-certification-reimbursement.dto';
import {
  ApproveCertificationReimbursementDto,
  RejectCertificationReimbursementDto,
} from './review-certification-reimbursement.dto';
import { CertificationReimbursementListQueryDto } from './certification-reimbursement-list-query.dto';

const reimbursementInclude = {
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
  reviewer: {
    select: {
      id: true,
      displayName: true,
      email: true,
    },
  },
} satisfies Prisma.CertificationReimbursementInclude;

type ReimbursementRecord = Prisma.CertificationReimbursementGetPayload<{
  include: typeof reimbursementInclude;
}>;

@Injectable()
export class CertificationReimbursementService {
  constructor(private readonly prisma: PrismaService) {}

  private isLearningRole(actor: AuthenticatedUser) {
    return actor.roles.some((role) =>
      ['LEARNING_AND_DEVELOPMENT', 'LEARNING_DEVELOPMENT', 'ADMIN'].includes(
        role,
      ),
    );
  }

  private canListAll(actor: AuthenticatedUser) {
    return (
      actor.permissions.includes('reimbursements.read') &&
      this.isLearningRole(actor)
    );
  }

  private canReview(actor: AuthenticatedUser) {
    return (
      actor.permissions.includes('reimbursements.review') &&
      this.isLearningRole(actor)
    );
  }

  private canMarkPaid(actor: AuthenticatedUser) {
    return (
      actor.permissions.includes('reimbursements.mark-paid') &&
      this.isLearningRole(actor)
    );
  }

  private requireEmployeeId(actor: AuthenticatedUser) {
    if (!actor.employeeId) {
      throw new ForbiddenException(
        'No employee profile is linked to your account',
      );
    }
    return actor.employeeId;
  }

  private mapResponse(record: ReimbursementRecord) {
    return {
      id: record.id,
      employeeId: record.employeeId,
      certificationName: record.certificationName,
      certificationProvider: record.certificationProvider,
      certificationDate: record.certificationDate.toISOString(),
      requestedAmount: Number(record.requestedAmount),
      currency: record.currency,
      justification: record.justification,
      status: record.status,
      reviewerId: record.reviewerId,
      reviewRemarks: record.reviewRemarks,
      submittedDate: record.submittedDate?.toISOString() ?? null,
      reviewedDate: record.reviewedDate?.toISOString() ?? null,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
      employee: {
        id: record.employee.id,
        employeeNumber: record.employee.employeeNumber,
        firstName: record.employee.firstName,
        lastName: record.employee.lastName,
        email: record.employee.email,
      },
      reviewer: record.reviewer,
    };
  }

  private auditValue(record: ReimbursementRecord) {
    return {
      employeeId: record.employeeId,
      certificationName: record.certificationName,
      certificationProvider: record.certificationProvider,
      certificationDate: record.certificationDate.toISOString(),
      requestedAmount: Number(record.requestedAmount),
      currency: record.currency,
      justification: record.justification,
      status: record.status,
      reviewerId: record.reviewerId,
      reviewRemarks: record.reviewRemarks,
      submittedDate: record.submittedDate?.toISOString() ?? null,
      reviewedDate: record.reviewedDate?.toISOString() ?? null,
    };
  }

  async create(
    data: CreateCertificationReimbursementDto,
    actor: AuthenticatedUser,
  ) {
    if (!actor.permissions.includes('reimbursements.create')) {
      throw new ForbiddenException(
        'Permission "reimbursements.create" is required',
      );
    }
    const employeeId = this.requireEmployeeId(actor);

    return this.prisma.$transaction(async (tx) => {
      const employee = await tx.employee.findUnique({
        where: { id: employeeId },
        select: { id: true },
      });
      if (!employee) throw new NotFoundException('Employee not found');

      const created = await tx.certificationReimbursement.create({
        data: {
          employeeId,
          certificationName: data.certificationName,
          certificationProvider: data.certificationProvider,
          certificationDate: new Date(data.certificationDate),
          requestedAmount: new Prisma.Decimal(data.requestedAmount),
          currency: data.currency ?? 'INR',
          justification: data.justification,
          status: CertificationReimbursementStatus.DRAFT,
        },
        include: reimbursementInclude,
      });

      await tx.auditLog.create({
        data: buildAuditRecord({
          entityType: 'CERTIFICATION_REIMBURSEMENT',
          entityId: created.id,
          action: 'CREATE',
          actorId: actor.id,
          actorDisplayName: actor.displayName,
          after: this.auditValue(created),
        }),
      });

      return this.mapResponse(created);
    });
  }

  async updateDraft(
    id: string,
    data: UpdateCertificationReimbursementDto,
    actor: AuthenticatedUser,
  ) {
    if (!actor.permissions.includes('reimbursements.create')) {
      throw new ForbiddenException(
        'Permission "reimbursements.create" is required',
      );
    }
    const employeeId = this.requireEmployeeId(actor);
    if (Object.values(data).every((value) => value === undefined)) {
      throw new BadRequestException('At least one field must be supplied');
    }

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.certificationReimbursement.findFirst({
        where: { id, employeeId },
        include: reimbursementInclude,
      });
      if (!existing) {
        throw new NotFoundException('Reimbursement request not found');
      }
      if (existing.status !== CertificationReimbursementStatus.DRAFT) {
        throw new ConflictException(
          'Only draft reimbursement requests can be edited',
        );
      }

      const updated = await tx.certificationReimbursement.update({
        where: { id },
        data: {
          ...(data.certificationName !== undefined
            ? { certificationName: data.certificationName }
            : {}),
          ...(data.certificationProvider !== undefined
            ? { certificationProvider: data.certificationProvider }
            : {}),
          ...(data.certificationDate !== undefined
            ? { certificationDate: new Date(data.certificationDate) }
            : {}),
          ...(data.requestedAmount !== undefined
            ? { requestedAmount: new Prisma.Decimal(data.requestedAmount) }
            : {}),
          ...(data.currency !== undefined ? { currency: data.currency } : {}),
          ...(data.justification !== undefined
            ? { justification: data.justification }
            : {}),
        },
        include: reimbursementInclude,
      });

      await tx.auditLog.create({
        data: buildAuditRecord({
          entityType: 'CERTIFICATION_REIMBURSEMENT',
          entityId: id,
          action: 'UPDATE',
          actorId: actor.id,
          actorDisplayName: actor.displayName,
          before: this.auditValue(existing),
          after: this.auditValue(updated),
        }),
      });

      return this.mapResponse(updated);
    });
  }

  async submit(id: string, actor: AuthenticatedUser) {
    if (!actor.permissions.includes('reimbursements.create')) {
      throw new ForbiddenException(
        'Permission "reimbursements.create" is required',
      );
    }
    const employeeId = this.requireEmployeeId(actor);

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.certificationReimbursement.findFirst({
        where: { id, employeeId },
        include: reimbursementInclude,
      });
      if (!existing) {
        throw new NotFoundException('Reimbursement request not found');
      }
      if (existing.status !== CertificationReimbursementStatus.DRAFT) {
        throw new ConflictException(
          'Only draft reimbursement requests can be submitted',
        );
      }

      const submittedDate = new Date();
      const updated = await tx.certificationReimbursement.update({
        where: { id },
        data: {
          status: CertificationReimbursementStatus.SUBMITTED,
          submittedDate,
        },
        include: reimbursementInclude,
      });

      await tx.auditLog.create({
        data: buildAuditRecord({
          entityType: 'CERTIFICATION_REIMBURSEMENT',
          entityId: id,
          action: 'SUBMIT',
          actorId: actor.id,
          actorDisplayName: actor.displayName,
          before: this.auditValue(existing),
          after: this.auditValue(updated),
        }),
      });

      return this.mapResponse(updated);
    });
  }

  async cancel(id: string, actor: AuthenticatedUser) {
    if (!actor.permissions.includes('reimbursements.create')) {
      throw new ForbiddenException(
        'Permission "reimbursements.create" is required',
      );
    }
    const employeeId = this.requireEmployeeId(actor);

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.certificationReimbursement.findFirst({
        where: { id, employeeId },
        include: reimbursementInclude,
      });
      if (!existing) {
        throw new NotFoundException('Reimbursement request not found');
      }
      if (
        existing.status !== CertificationReimbursementStatus.DRAFT &&
        existing.status !== CertificationReimbursementStatus.SUBMITTED &&
        existing.status !== CertificationReimbursementStatus.REJECTED
      ) {
        throw new ConflictException(
          'This reimbursement request can no longer be cancelled',
        );
      }

      const updated = await tx.certificationReimbursement.update({
        where: { id },
        data: { status: CertificationReimbursementStatus.CANCELLED },
        include: reimbursementInclude,
      });

      await tx.auditLog.create({
        data: buildAuditRecord({
          entityType: 'CERTIFICATION_REIMBURSEMENT',
          entityId: id,
          action: 'CANCEL',
          actorId: actor.id,
          actorDisplayName: actor.displayName,
          before: this.auditValue(existing),
          after: this.auditValue(updated),
        }),
      });

      return this.mapResponse(updated);
    });
  }

  async listOwn(actor: AuthenticatedUser, query: CertificationReimbursementListQueryDto) {
    if (!actor.permissions.includes('reimbursements.create')) {
      throw new ForbiddenException(
        'Permission "reimbursements.create" is required',
      );
    }
    const employeeId = this.requireEmployeeId(actor);
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 20));
    const where: Prisma.CertificationReimbursementWhereInput = {
      employeeId,
      ...(query.status ? { status: query.status } : {}),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.certificationReimbursement.findMany({
        where,
        include: reimbursementInclude,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.certificationReimbursement.count({ where }),
    ]);

    return {
      data: data.map((record) => this.mapResponse(record)),
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    };
  }

  async listForReview(
    actor: AuthenticatedUser,
    query: CertificationReimbursementListQueryDto,
  ) {
    if (!this.canListAll(actor)) {
      throw new ForbiddenException(
        'Learning & Development review permission is required',
      );
    }
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 20));
    const where: Prisma.CertificationReimbursementWhereInput = {
      ...(query.status ? { status: query.status } : {}),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.certificationReimbursement.findMany({
        where,
        include: reimbursementInclude,
        orderBy: [{ submittedDate: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.certificationReimbursement.count({ where }),
    ]);

    return {
      data: data.map((record) => this.mapResponse(record)),
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    };
  }

  async get(id: string, actor: AuthenticatedUser) {
    const record = await this.prisma.certificationReimbursement.findUnique({
      where: { id },
      include: reimbursementInclude,
    });
    if (!record) throw new NotFoundException('Reimbursement request not found');

    if (
      record.employeeId !== actor.employeeId &&
      !this.canListAll(actor)
    ) {
      throw new ForbiddenException(
        'You are not authorized to view this reimbursement request',
      );
    }

    return this.mapResponse(record);
  }

  private async notifyEmployee(
    tx: Prisma.TransactionClient,
    record: ReimbursementRecord,
    type: NotificationType,
    title: string,
    message: string,
  ) {
    const userId = record.employee.user?.id;
    if (!userId) return;
    await tx.notification.create({
      data: {
        userId,
        type,
        title,
        message,
        certificationReimbursementId: record.id,
      },
    });
  }

  private assertNotOwnRequest(record: ReimbursementRecord, actor: AuthenticatedUser) {
    if (actor.employeeId && actor.employeeId === record.employeeId) {
      throw new ForbiddenException(
        'Employees cannot review their own reimbursement requests',
      );
    }
  }

  async approve(
    id: string,
    data: ApproveCertificationReimbursementDto,
    actor: AuthenticatedUser,
  ) {
    if (!this.canReview(actor)) {
      throw new ForbiddenException(
        'Learning & Development review permission is required',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.certificationReimbursement.findUnique({
        where: { id },
        include: reimbursementInclude,
      });
      if (!existing) {
        throw new NotFoundException('Reimbursement request not found');
      }
      this.assertNotOwnRequest(existing, actor);
      if (existing.status !== CertificationReimbursementStatus.SUBMITTED) {
        throw new ConflictException(
          'Only submitted reimbursement requests can be approved',
        );
      }

      const updated = await tx.certificationReimbursement.update({
        where: { id },
        data: {
          status: CertificationReimbursementStatus.APPROVED,
          reviewerId: actor.id,
          reviewRemarks: data.reviewRemarks ?? null,
          reviewedDate: new Date(),
        },
        include: reimbursementInclude,
      });

      await tx.auditLog.create({
        data: buildAuditRecord({
          entityType: 'CERTIFICATION_REIMBURSEMENT',
          entityId: id,
          action: 'APPROVE',
          actorId: actor.id,
          actorDisplayName: actor.displayName,
          before: this.auditValue(existing),
          after: this.auditValue(updated),
          justification: data.reviewRemarks,
        }),
      });
      await this.notifyEmployee(
        tx,
        updated,
        NotificationType.REIMBURSEMENT_APPROVED,
        'Certification reimbursement approved',
        `Your ${updated.certificationName} reimbursement request was approved.`,
      );

      return this.mapResponse(updated);
    });
  }

  async reject(
    id: string,
    data: RejectCertificationReimbursementDto,
    actor: AuthenticatedUser,
  ) {
    if (!this.canReview(actor)) {
      throw new ForbiddenException(
        'Learning & Development review permission is required',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.certificationReimbursement.findUnique({
        where: { id },
        include: reimbursementInclude,
      });
      if (!existing) {
        throw new NotFoundException('Reimbursement request not found');
      }
      this.assertNotOwnRequest(existing, actor);
      if (existing.status !== CertificationReimbursementStatus.SUBMITTED) {
        throw new ConflictException(
          'Only submitted reimbursement requests can be rejected',
        );
      }

      const updated = await tx.certificationReimbursement.update({
        where: { id },
        data: {
          status: CertificationReimbursementStatus.REJECTED,
          reviewerId: actor.id,
          reviewRemarks: data.reviewRemarks,
          reviewedDate: new Date(),
        },
        include: reimbursementInclude,
      });

      await tx.auditLog.create({
        data: buildAuditRecord({
          entityType: 'CERTIFICATION_REIMBURSEMENT',
          entityId: id,
          action: 'REJECT',
          actorId: actor.id,
          actorDisplayName: actor.displayName,
          before: this.auditValue(existing),
          after: this.auditValue(updated),
          justification: data.reviewRemarks,
        }),
      });
      await this.notifyEmployee(
        tx,
        updated,
        NotificationType.REIMBURSEMENT_REJECTED,
        'Certification reimbursement rejected',
        `Your ${updated.certificationName} reimbursement request was rejected.`,
      );

      return this.mapResponse(updated);
    });
  }

  async markPaid(id: string, actor: AuthenticatedUser) {
    if (!this.canMarkPaid(actor)) {
      throw new ForbiddenException(
        'Learning & Development payment permission is required',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.certificationReimbursement.findUnique({
        where: { id },
        include: reimbursementInclude,
      });
      if (!existing) {
        throw new NotFoundException('Reimbursement request not found');
      }
      this.assertNotOwnRequest(existing, actor);
      if (existing.status !== CertificationReimbursementStatus.APPROVED) {
        throw new ConflictException(
          'Only approved reimbursement requests can be marked as paid',
        );
      }

      const updated = await tx.certificationReimbursement.update({
        where: { id },
        data: { status: CertificationReimbursementStatus.PAID },
        include: reimbursementInclude,
      });

      await tx.auditLog.create({
        data: buildAuditRecord({
          entityType: 'CERTIFICATION_REIMBURSEMENT',
          entityId: id,
          action: 'MARK_PAID',
          actorId: actor.id,
          actorDisplayName: actor.displayName,
          before: this.auditValue(existing),
          after: this.auditValue(updated),
        }),
      });
      await this.notifyEmployee(
        tx,
        updated,
        NotificationType.REIMBURSEMENT_PAID,
        'Certification reimbursement paid',
        `Payment for your ${updated.certificationName} reimbursement request was marked complete.`,
      );

      return this.mapResponse(updated);
    });
  }
}
