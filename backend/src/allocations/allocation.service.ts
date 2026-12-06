
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAllocationDto } from './create-allocation.dto';
import { UpdateAllocationDto } from './update-allocation.dto';
import { StatusUpdateDto } from './status-update.dto';
import { AllocationQueryDto } from './allocation-query.dto';
import { buildAuditRecord } from '../audit/audit-record';
import { NotificationType } from '@prisma/client';
import { ResourceRequestFulfillmentService } from '../resource-request/resource-request-fulfillment.service';

@Injectable()
export class AllocationService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly fulfillmentService: ResourceRequestFulfillmentService,
  ) {}

  private get prisma() {
    return this.prismaService;
  }

  private static readonly allowedStatusTransitions: Record<
    string,
    string[]
  > = {
    PENDING: ['CONFIRMED', 'CANCELLED'],
    CONFIRMED: ['RELEASED', 'COMPLETED', 'CANCELLED'],
    RELEASED: [],
    CANCELLED: [],
    COMPLETED: [],
  };

  private validateDates(start: Date, end?: Date | null) {
    if (Number.isNaN(start.getTime()) || (end && Number.isNaN(end.getTime()))) {
      throw new BadRequestException('Allocation dates must be valid');
    }
    if (end && end < start) {
      throw new BadRequestException('End date must be on or after start date');
    }
  }

  private validatePercentage(value: number) {
    if (!Number.isFinite(value) || value <= 0 || value > 100) {
      throw new BadRequestException(
        'Allocation percentage must be between 1 and 100',
      );
    }
  }

  private async checkCapacity(
    tx: any,
    employeeId: string,
    startDate: Date,
    endDate: Date | null,
    percentage: number,
    excludeId?: string,
  ) {
    const allocations = await tx.allocation.findMany({
      where: {
        employeeId,
        status: { in: ['PENDING', 'CONFIRMED'] },
        ...(excludeId ? { id: { not: excludeId } } : {}),
        startDate: { lte: endDate ?? new Date('9999-12-31') },
        OR: [
          { endDate: null },
          { endDate: { gte: startDate } },
        ],
      },
      select: {
        allocationPercentage: true,
        startDate: true,
        endDate: true,
      },
    });

    const boundaries: number[] = [
      startDate.getTime(),
      ...(endDate ? [endDate.getTime()] : []),
    ];

    for (const allocation of allocations) {
      boundaries.push(allocation.startDate.getTime());
      if (allocation.endDate) {
        boundaries.push(allocation.endDate.getTime());
      }
    }

    for (const boundary of boundaries) {
      const activeAtBoundary = allocations
        .filter(
          (a) =>
            a.startDate.getTime() <= boundary &&
            (!a.endDate || a.endDate.getTime() >= boundary),
        )
        .reduce((sum, a) => sum + a.allocationPercentage, 0);

      if (
        boundary >= startDate.getTime() &&
        (!endDate || boundary <= endDate.getTime()) &&
        activeAtBoundary + percentage > 100
      ) {
        throw new ConflictException(
          'Employee allocation capacity would exceed 100%',
        );
      }
    }

    const existingAtStart = allocations
      .filter(
        (a) =>
          a.startDate <= startDate &&
          (!a.endDate || a.endDate >= startDate),
      )
      .reduce((sum, a) => sum + a.allocationPercentage, 0);

    if (existingAtStart + percentage > 100) {
      throw new ConflictException(
        'Employee allocation capacity would exceed 100%',
      );
    }
  }

  private async writeAudit(
    tx: any,
    actorId: string,
    allocationId: string,
    action: string,
    beforeValue: any,
    afterValue: any,
    justification?: string | null,
  ) {
    // Actor is always the authenticated user id passed by the controller;
    // IP and correlation ID come from the trusted request context.
    await tx.auditLog.create({
      data: buildAuditRecord({
        entityType: 'ALLOCATION',
        entityId: allocationId,
        action,
        actorId,
        before: beforeValue,
        after: afterValue,
        justification,
      }),
    });
  }

  private async writeHistory(
    tx: any,
    actorId: string,
    allocation: any,
    changes: {
      previousPercentage?: number | null;
      newPercentage?: number | null;
      previousStartDate?: Date | null;
      newStartDate?: Date | null;
      previousEndDate?: Date | null;
      newEndDate?: Date | null;
      previousStatus?: string | null;
      newStatus: string;
      reason?: string | null;
    },
  ) {
    return tx.allocationHistory.create({
      data: {
        allocationId: allocation.id,
        employeeId: allocation.employeeId,
        resourceRequestId: allocation.resourceRequestId,
        actorId,
        ...changes,
      },
    });
  }

  private async notifyEmployee(
    tx: any,
    employeeId: string,
    allocationHistoryId: string,
    type: NotificationType,
    title: string,
    message: string,
  ) {
    try {
      const recipients = await tx.user.findMany({
        where: { employeeId, status: 'ACTIVE' },
        select: { id: true },
      });
      if (!recipients.length) return;
      await tx.notification.createMany({
        data: recipients.map((recipient: { id: string }) => ({
          userId: recipient.id,
          allocationHistoryId,
          type,
          title,
          message,
        })),
        skipDuplicates: true,
      });
    } catch {
      // Notification delivery is best-effort and must not undo a committed allocation.
    }
  }

  /**
   * Creates one allocation after applying the canonical request, employee,
   * date, duplicate and capacity safeguards. The caller owns the transaction
   * and may provide already-acquired employee/request locks.
   */
  async createAllocationInTransaction(
    tx: any,
    dto: CreateAllocationDto,
    actorId: string,
    options: {
      locksAcquired?: boolean;
      initialStatus?: 'PENDING' | 'CONFIRMED';
      reason?: string;
    } = {},
  ) {
    const employeeId = dto.employeeId;
    const startDate = new Date(dto.startDate);
    const endDate = new Date(dto.endDate);
    const percentage = dto.allocationPercentage ?? 100;

    this.validateDates(startDate, endDate);
    this.validatePercentage(percentage);

    if (!options.locksAcquired) {
      await tx.$queryRaw`
        SELECT "id" FROM "Employee"
        WHERE "id" = ${employeeId}
        FOR UPDATE
      `;
    }

    const employee = await tx.employee.findUnique({
      where: { id: employeeId },
    });

    if (!employee) {
      throw new NotFoundException('Employee not found');
    }

    if (employee.status !== 'ACTIVE') {
      throw new BadRequestException(
        'Allocations can only be created for active employees',
      );
    }
    if (startDate < employee.hireDate) {
      throw new BadRequestException(
        'Allocation cannot start before the employee hire date',
      );
    }

    const project = await tx.project.findUnique({
      where: { id: dto.projectId },
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    if (!options.locksAcquired) {
      await this.fulfillmentService.lockRequest(tx, dto.resourceRequestId);
    }

    const request = await tx.resourceRequest.findUnique({
      where: { id: dto.resourceRequestId },
    });

    if (!request) {
      throw new NotFoundException('Resource request not found');
    }
    if (request.projectId !== dto.projectId) {
      throw new BadRequestException(
        'Allocation project must match the resource request project',
      );
    }
    if (request.status === 'EXPIRED') {
      throw new BadRequestException(
        'Expired resource requests cannot receive new allocations',
      );
    }
    if (request.status !== 'APPROVED') {
      throw new BadRequestException(
        'Only approved resource requests can be allocated',
      );
    }
    if (
      startDate < request.dateRangeStart ||
      endDate > request.dateRangeEnd
    ) {
      throw new BadRequestException(
        'Allocation dates must be within the resource request period',
      );
    }

    const duplicateAllocation = await tx.allocation.findFirst({
      where: {
        employeeId,
        resourceRequestId: dto.resourceRequestId,
        status: { in: ['PENDING', 'CONFIRMED'] },
      },
      select: { id: true, status: true },
    });

    if (duplicateAllocation) {
      throw new ConflictException(
        'Employee already has an active allocation for this resource request',
      );
    }

    await this.checkCapacity(
      tx,
      employeeId,
      startDate,
      endDate,
      percentage,
    );

    const initialStatus = options.initialStatus ?? 'PENDING';
    const allocation = await tx.allocation.create({
      data: {
        employeeId,
        resourceRequestId: dto.resourceRequestId ?? null,
        allocationPercentage: percentage,
        startDate,
        endDate,
        notes: dto.notes ?? null,
        status: initialStatus,
      },
    });

    await this.writeAudit(
      tx,
      actorId,
      allocation.id,
      'CREATE',
      null,
      allocation,
      dto.notes ?? null,
    );
    const history = await this.writeHistory(tx, actorId, allocation, {
      previousPercentage: null,
      newPercentage: allocation.allocationPercentage,
      previousStartDate: null,
      newStartDate: allocation.startDate,
      previousEndDate: null,
      newEndDate: allocation.endDate,
      previousStatus: null,
      newStatus: allocation.status,
      reason:
        options.reason ??
        dto.notes ??
        'Allocation submitted for confirmation',
    });
    return { allocation, historyId: history.id };
  }

  async notifyAllocationCreated(employeeId: string, historyId: string) {
    await this.notifyEmployee(
      this.prisma,
      employeeId,
      historyId,
      NotificationType.ALLOCATION_CREATED,
      'Allocation confirmed',
      'A Resource Manager confirmed a new allocation for you.',
    );
  }

  async createAllocation(dto: CreateAllocationDto, actorId: string) {
    const employeeId = dto.employeeId;
    const startDate = new Date(dto.startDate);
    const endDate = new Date(dto.endDate);
    const percentage = dto.allocationPercentage ?? 100;

    this.validateDates(startDate, endDate);
    this.validatePercentage(percentage);

    const result = await this.prisma.$transaction((tx: any) =>
      this.createAllocationInTransaction(tx, dto, actorId),
    );
    await this.notifyEmployee(
      this.prisma,
      employeeId,
      result.historyId,
      NotificationType.ALLOCATION_CREATED,
      'Allocation submitted',
      'A new allocation is pending Resource Manager confirmation.',
    );
    return result.allocation;
  }

  async listAllocations(
    query: AllocationQueryDto,
    viewer?: { employeeId: string | null; canReadAll: boolean },
  ) {
    const page = Math.max(Number(query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(query.limit) || 10, 1), 100);

    const where: any = {};

    if (viewer && !viewer.canReadAll) {
      where.employeeId = viewer.employeeId || '__no_employee_profile__';
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.employeeId) {
      where.employeeId = query.employeeId;
    }

    // Filter allocations using the related employee's work mode and shift.
    if (query.workMode || query.shift) {
      where.employee = {
        ...(query.workMode ? { workMode: query.workMode } : {}),
        ...(query.shift ? { shift: query.shift } : {}),
      };
    }

    if (query.projectId) {
      where.resourceRequest = { projectId: query.projectId };
    }

    if (query.resourceRequestId) {
      where.resourceRequestId = query.resourceRequestId;
    }

    if (query.startDate || query.endDate) {
      where.AND = [];

      if (query.startDate) {
        where.AND.push({
          OR: [
            { endDate: null },
            { endDate: { gte: new Date(query.startDate) } },
          ],
        });
      }

      if (query.endDate) {
        where.AND.push({
          startDate: {
            lte: new Date(query.endDate),
          },
        });
      }
    }

    const [data, total] = await this.prisma.$transaction([
      this.prisma.allocation.findMany({
        where,
        include: {
          employee: {
            select: {
              id: true,
              employeeNumber: true,
              firstName: true,
              lastName: true,
              title: true,
              workMode: true,
              shift: true,
              location: true,
            },
          },
          resourceRequest: {
            select: {
              id: true,
              title: true,
              project: { select: { id: true, name: true, customer: true } },
            },
          },
        },
        orderBy: { startDate: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.allocation.count({ where }),
    ]);

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getAllocation(
    id: string,
    viewer?: { employeeId: string | null; canReadAll: boolean },
  ) {
    const allocation = await this.prisma.allocation.findUnique({
      where: { id },
      include: {
        employee: {
          select: {
            id: true,
            employeeNumber: true,
            firstName: true,
            lastName: true,
            title: true,
            workMode: true,
            shift: true,
            location: true,
          },
        },
        resourceRequest: {
          select: {
            id: true,
            title: true,
            project: { select: { id: true, name: true, customer: true } },
          },
        },
        history: {
          include: {
            actor: { select: { id: true, displayName: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!allocation) throw new NotFoundException('Allocation not found');
    if (
      viewer &&
      !viewer.canReadAll &&
      allocation.employeeId !== viewer.employeeId
    ) {
      throw new ForbiddenException(
        'You do not have permission to view this allocation',
      );
    }

    const auditLogs = await this.prisma.auditLog.findMany({
      where: { entityId: id, entityType: 'ALLOCATION' },
      orderBy: { timestamp: 'desc' },
    });

    return {
      ...allocation,
      auditLogs,
    };
  }

  async updateAllocation(
    id: string,
    dto: UpdateAllocationDto,
    actorId: string,
  ) {
    const result = await this.prisma.$transaction(async (tx: any) => {
      const initial = await tx.allocation.findUnique({
        where: { id },
      });

      if (!initial) {
        throw new NotFoundException('Allocation not found');
      }

      await tx.$queryRaw`
        SELECT "id" FROM "Employee"
        WHERE "id" = ${initial.employeeId}
        FOR UPDATE
      `;

      const existing = await tx.allocation.findUnique({ where: { id } });
      if (!existing) throw new NotFoundException('Allocation not found');

      if (
        existing.status === 'CANCELLED' ||
        existing.status === 'RELEASED'
      ) {
        throw new BadRequestException(
          'Cancelled or released allocations cannot be modified',
        );
      }

      if (existing.status === 'COMPLETED') {
        throw new BadRequestException(
          'Completed allocations cannot be modified',
        );
      }

      const startDate = dto.startDate
        ? new Date(dto.startDate)
        : existing.startDate;

      const endDate =
        dto.endDate !== undefined
          ? dto.endDate
            ? new Date(dto.endDate)
            : null
          : existing.endDate;

      const percentage =
        dto.allocationPercentage ?? existing.allocationPercentage;

      this.validateDates(startDate, endDate);
      this.validatePercentage(percentage);

      await this.checkCapacity(
        tx,
        existing.employeeId,
        startDate,
        endDate,
        percentage,
        id,
      );

      const updated = await tx.allocation.update({
        where: { id },
        data: {
          startDate,
          endDate,
          allocationPercentage: percentage,
          ...(dto.notes !== undefined
            ? { notes: dto.notes }
            : {}),
        },
      });

      await this.writeAudit(
        tx,
        actorId,
        id,
        'UPDATE',
        existing,
        updated,
        dto.reason ?? dto.notes ?? null,
      );
      const history = await this.writeHistory(tx, actorId, updated, {
        previousPercentage: existing.allocationPercentage,
        newPercentage: updated.allocationPercentage,
        previousStartDate: existing.startDate,
        newStartDate: updated.startDate,
        previousEndDate: existing.endDate,
        newEndDate: updated.endDate,
        previousStatus: existing.status,
        newStatus: updated.status,
        reason: dto.reason ?? dto.notes ?? null,
      });
      return { allocation: updated, historyId: history.id };
    });
    await this.notifyEmployee(
      this.prisma,
      result.allocation.employeeId,
      result.historyId,
      NotificationType.ALLOCATION_UPDATED,
      'Allocation updated',
      'One of your allocation details has changed.',
    );
    return result.allocation;
  }

  async updateAllocationStatus(
    id: string,
    dto: StatusUpdateDto,
    actorId: string,
  ) {
    const result = await this.prisma.$transaction(async (tx: any) => {
      const initial = await tx.allocation.findUnique({
        where: { id },
      });

      if (!initial) {
        throw new NotFoundException('Allocation not found');
      }

      await tx.$queryRaw`
        SELECT "id" FROM "Employee"
        WHERE "id" = ${initial.employeeId}
        FOR UPDATE
      `;
      const existing = await tx.allocation.findUnique({ where: { id } });
      if (!existing) throw new NotFoundException('Allocation not found');

      if (existing.status === 'CANCELLED' || existing.status === 'RELEASED') {
        throw new BadRequestException(
          'Cancelled or released allocations cannot be reactivated',
        );
      }

      if (existing.status === 'COMPLETED') {
        throw new BadRequestException(
          'Completed allocations cannot change status',
        );
      }

      const targetStatus = dto.status as string;

      if (!['PENDING', 'CONFIRMED', 'RELEASED', 'CANCELLED', 'COMPLETED'].includes(targetStatus)) {
        throw new BadRequestException('Invalid allocation status');
      }

      const allowedTargets =
        AllocationService.allowedStatusTransitions[existing.status] ?? [];
      if (!allowedTargets.includes(targetStatus)) {
        throw new BadRequestException(
          `Invalid allocation status transition from ${existing.status} to ${targetStatus}`,
        );
      }

      if (targetStatus === 'CONFIRMED') {
        await this.checkCapacity(
          tx,
          existing.employeeId,
          existing.startDate,
          existing.endDate,
          existing.allocationPercentage,
          id,
        );
      }

      const updated = await tx.allocation.update({
        where: { id },
        data: { status: targetStatus },
      });

      await this.writeAudit(
        tx,
        actorId,
        id,
        targetStatus,
        existing,
        updated,
        dto.reason ?? null,
      );
      const history = await this.writeHistory(tx, actorId, updated, {
        previousPercentage: existing.allocationPercentage,
        newPercentage: updated.allocationPercentage,
        previousStartDate: existing.startDate,
        newStartDate: updated.startDate,
        previousEndDate: existing.endDate,
        newEndDate: updated.endDate,
        previousStatus: existing.status,
        newStatus: updated.status,
        reason: dto.reason ?? null,
      });

      if (existing.resourceRequestId) {
        if (targetStatus === 'CONFIRMED') {
          await this.fulfillmentService.reconcile(
            tx,
            existing.resourceRequestId,
            actorId,
            { reason: dto.reason ?? null },
          );
        } else if (
          targetStatus === 'RELEASED' ||
          targetStatus === 'CANCELLED'
        ) {
          await this.fulfillmentService.reconcile(
            tx,
            existing.resourceRequestId,
            actorId,
            {
              reverseWhenBelow: true,
              reason:
                dto.reason ??
                `Allocation ${targetStatus.toLowerCase()}; request fulfillment reconciled.`,
            },
          );
        }
      }
      return { allocation: updated, historyId: history.id };
    });
    await this.notifyEmployee(
      this.prisma,
      result.allocation.employeeId,
      result.historyId,
      result.allocation.status === 'CANCELLED' || result.allocation.status === 'RELEASED'
        ? NotificationType.ALLOCATION_CANCELLED
        : NotificationType.ALLOCATION_UPDATED,
      result.allocation.status === 'CANCELLED' || result.allocation.status === 'RELEASED'
        ? 'Allocation cancelled'
        : 'Allocation status updated',
      'The status of one of your allocations has changed.',
    );
    return result.allocation;
  }

  async cancelAllocation(id: string, actorId: string) {
    const result = await this.prisma.$transaction(async (tx: any) => {
      const initial = await tx.allocation.findUnique({
        where: { id },
      });

      if (!initial) {
        throw new NotFoundException('Allocation not found');
      }
      await tx.$queryRaw`
        SELECT "id" FROM "Employee"
        WHERE "id" = ${initial.employeeId}
        FOR UPDATE
      `;
      const existing = await tx.allocation.findUnique({ where: { id } });
      if (!existing) throw new NotFoundException('Allocation not found');

      if (
        existing.status === 'CANCELLED' ||
        existing.status === 'RELEASED'
      ) {
        throw new BadRequestException(
          'Allocation is already cancelled or released',
        );
      }

      const updated = await tx.allocation.update({
        where: { id },
        data: { status: 'CANCELLED' },
      });

      await this.writeAudit(
        tx,
        actorId,
        id,
        'CANCEL',
        existing,
        updated,
        'Allocation cancelled',
      );
      const history = await this.writeHistory(tx, actorId, updated, {
        previousPercentage: existing.allocationPercentage,
        newPercentage: updated.allocationPercentage,
        previousStartDate: existing.startDate,
        newStartDate: updated.startDate,
        previousEndDate: existing.endDate,
        newEndDate: updated.endDate,
        previousStatus: existing.status,
        newStatus: updated.status,
        reason: 'Allocation cancelled',
      });

      if (
        existing.resourceRequestId &&
        existing.status === 'CONFIRMED'
      ) {
        await this.fulfillmentService.reconcile(
          tx,
          existing.resourceRequestId,
          actorId,
          {
            reverseWhenBelow: true,
            reason: 'Allocation cancelled; request fulfillment reconciled.',
          },
        );
      }
      return { allocation: updated, historyId: history.id };
    });
    await this.notifyEmployee(
      this.prisma,
      result.allocation.employeeId,
      result.historyId,
      NotificationType.ALLOCATION_CANCELLED,
      'Allocation cancelled',
      'One of your allocations has been cancelled.',
    );
    return result.allocation;
  }
}
