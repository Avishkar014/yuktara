
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAllocationDto } from './create-allocation.dto';
import { UpdateAllocationDto } from './update-allocation.dto';
import { StatusUpdateDto } from './status-update.dto';
import { AllocationQueryDto } from './allocation-query.dto';

@Injectable()
export class AllocationService {
  constructor(private readonly prismaService: PrismaService) {}

  private get prisma() {
    return this.prismaService;
  }

  private validateDates(start: Date, end?: Date | null) {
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
  ) {
    await tx.auditLog.create({
      data: {
        entityType: 'ALLOCATION',
        entityId: allocationId,
        action,
        beforeValue:
          beforeValue !== null && beforeValue !== undefined
            ? JSON.stringify(beforeValue)
            : null,
        afterValue:
          afterValue !== null && afterValue !== undefined
            ? JSON.stringify(afterValue)
            : null,
        actorId,
      },
    });
  }

  async createAllocation(dto: CreateAllocationDto, actorId: string) {
    const employeeId = dto.employeeId;
    const startDate = new Date(dto.startDate);
    const endDate = dto.endDate
      ? new Date(dto.endDate)
      : null;
    const percentage = dto.allocationPercentage ?? 100;

    this.validateDates(startDate, endDate);
    this.validatePercentage(percentage);

    return this.prisma.$transaction(async (tx: any) => {
      await tx.$queryRaw`
        SELECT "id" FROM "Employee"
        WHERE "id" = ${employeeId}
        FOR UPDATE
      `;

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

      const project = await tx.project.findUnique({
        where: { id: dto.projectId },
      });

      if (!project) {
        throw new NotFoundException('Project not found');
      }

      if (dto.resourceRequestId) {
        const request = await tx.resourceRequest.findUnique({
          where: { id: dto.resourceRequestId },
        });

        if (!request) {
          throw new NotFoundException('Resource request not found');
        }
      }

      await this.checkCapacity(
        tx,
        employeeId,
        startDate,
        endDate,
        percentage,
      );

      const allocation = await tx.allocation.create({
        data: {
          employeeId,
          resourceRequestId: dto.resourceRequestId ?? null,
          allocationPercentage: percentage,
          startDate,
          endDate,
          notes: dto.notes ?? null,
          status: 'CONFIRMED',
        },
      });

      await this.writeAudit(
        tx,
        actorId,
        allocation.id,
        'CREATE',
        null,
        allocation,
      );

      return allocation;
    });
  }

  async listAllocations(query: AllocationQueryDto) {
    const page = Math.max(Number(query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(query.limit) || 10, 1), 100);

    const where: any = {};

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
          employee: true,
          resourceRequest: {
            include: { project: true },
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

  async getAllocation(id: string) {
    const allocation = await this.prisma.allocation.findUnique({
      where: { id },
      include: {
        employee: true,
        resourceRequest: {
          include: { project: true },
        },
      },
    });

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
    return this.prisma.$transaction(async (tx: any) => {
      const existing = await tx.allocation.findUnique({
        where: { id },
      });

      if (!existing) {
        throw new NotFoundException('Allocation not found');
      }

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

      await tx.$queryRaw`
        SELECT "id" FROM "Employee"
        WHERE "id" = ${existing.employeeId}
        FOR UPDATE
      `;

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

      if (existing.status === 'CONFIRMED') {
        await this.checkCapacity(
          tx,
          existing.employeeId,
          startDate,
          endDate,
          percentage,
          id,
        );
      }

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
      );

      return updated;
    });
  }

  async updateAllocationStatus(
    id: string,
    dto: StatusUpdateDto,
    actorId: string,
  ) {
    return this.prisma.$transaction(async (tx: any) => {
      const existing = await tx.allocation.findUnique({
        where: { id },
      });

      if (!existing) {
        throw new NotFoundException('Allocation not found');
      }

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

      if (!['PENDING', 'CONFIRMED', 'RELEASED', 'CANCELLED'].includes(targetStatus)) {
        throw new BadRequestException('Invalid allocation status');
      }

      if (targetStatus === 'CONFIRMED') {
        await tx.$queryRaw`
          SELECT "id" FROM "Employee"
          WHERE "id" = ${existing.employeeId}
          FOR UPDATE
        `;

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
        'UPDATE',
        existing,
        updated,
      );

      return updated;
    });
  }

  async cancelAllocation(id: string, actorId: string) {
    return this.prisma.$transaction(async (tx: any) => {
      const existing = await tx.allocation.findUnique({
        where: { id },
      });

      if (!existing) {
        throw new NotFoundException('Allocation not found');
      }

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
        'UPDATE',
        existing,
        updated,
      );

      return updated;
    });
  }
}
