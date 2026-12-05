import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { buildAuditRecord } from '../audit/audit-record';
import { MatchingService } from './matching.service';
import { ResourceRequestFulfillmentService } from '../resource-request/resource-request-fulfillment.service';
import {
  AddShortlistCandidateDto,
  UpdateShortlistNotesDto,
} from './shortlist.dto';

const shortlistInclude = {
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
      availabilityPercentage: true,
    },
  },
  shortlistedBy: {
    select: { id: true, displayName: true, email: true },
  },
} as const;

@Injectable()
export class ResourceRequestShortlistService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly matchingService: MatchingService,
    private readonly fulfillmentService: ResourceRequestFulfillmentService,
  ) {}

  async listShortlist(resourceRequestId: string) {
    const request = await this.prisma.resourceRequest.findUnique({
      where: { id: resourceRequestId },
      select: { id: true },
    });
    if (!request) {
      throw new NotFoundException('Resource request not found');
    }

    return this.prisma.resourceRequestShortlist.findMany({
      where: { resourceRequestId },
      include: shortlistInclude,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
  }

  async addCandidate(
    resourceRequestId: string,
    dto: AddShortlistCandidateDto,
    actorId: string,
  ) {
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT "id" FROM "Employee"
        WHERE "id" = ${dto.employeeId}
        FOR UPDATE
      `;
      await this.fulfillmentService.lockRequest(tx, resourceRequestId);

      const request = await tx.resourceRequest.findUnique({
        where: { id: resourceRequestId },
        select: { id: true, projectId: true, status: true },
      });
      if (!request) {
        throw new NotFoundException('Resource request not found');
      }
      if (request.status !== 'APPROVED') {
        throw new BadRequestException(
          'Candidates can only be shortlisted for approved resource requests',
        );
      }

      const { candidates } = await this.matchingService.findCandidates(
        resourceRequestId,
        tx,
      );
      const candidate = candidates.find(
        (item) => item.employee.id === dto.employeeId,
      );
      if (!candidate || !candidate.eligible) {
        throw new BadRequestException(
          'Only eligible candidates returned by matching can be shortlisted',
        );
      }

      const existing = await tx.resourceRequestShortlist.findUnique({
        where: {
          resourceRequestId_employeeId: {
            resourceRequestId,
            employeeId: dto.employeeId,
          },
        },
      });
      if (existing) {
        throw new ConflictException(
          'Employee is already shortlisted for this resource request',
        );
      }

      let created;
      try {
        created = await tx.resourceRequestShortlist.create({
          data: {
            resourceRequestId,
            employeeId: dto.employeeId,
            shortlistedById: actorId,
            notes: dto.notes?.trim() || null,
          },
          include: shortlistInclude,
        });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          throw new ConflictException(
            'Employee is already shortlisted for this resource request',
          );
        }
        throw error;
      }

      await tx.auditLog.create({
        data: buildAuditRecord({
          entityType: 'RESOURCE_REQUEST_SHORTLIST',
          entityId: created.id,
          action: 'CREATE',
          actorId,
          after: created,
          justification: created.notes,
          metadata: {
            resourceRequestId,
            employeeId: dto.employeeId,
          },
        }),
      });

      return created;
    });

    return result;
  }

  async updateNotes(
    resourceRequestId: string,
    employeeId: string,
    dto: UpdateShortlistNotesDto,
    actorId: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await this.fulfillmentService.lockRequest(tx, resourceRequestId);

      const existing = await tx.resourceRequestShortlist.findUnique({
        where: {
          resourceRequestId_employeeId: {
            resourceRequestId,
            employeeId,
          },
        },
        include: shortlistInclude,
      });
      if (!existing) {
        throw new NotFoundException('Shortlisted candidate not found');
      }

      const updated = await tx.resourceRequestShortlist.update({
        where: { id: existing.id },
        data: { notes: dto.notes?.trim() || null },
        include: shortlistInclude,
      });

      await tx.auditLog.create({
        data: buildAuditRecord({
          entityType: 'RESOURCE_REQUEST_SHORTLIST',
          entityId: existing.id,
          action: 'UPDATE_NOTES',
          actorId,
          before: { notes: existing.notes },
          after: { notes: updated.notes },
          justification: updated.notes,
          metadata: { resourceRequestId, employeeId },
        }),
      });

      return updated;
    });
  }

  async removeCandidate(
    resourceRequestId: string,
    employeeId: string,
    actorId: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await this.fulfillmentService.lockRequest(tx, resourceRequestId);

      const existing = await tx.resourceRequestShortlist.findUnique({
        where: {
          resourceRequestId_employeeId: {
            resourceRequestId,
            employeeId,
          },
        },
        include: shortlistInclude,
      });
      if (!existing) {
        throw new NotFoundException('Shortlisted candidate not found');
      }

      await tx.resourceRequestShortlist.delete({
        where: { id: existing.id },
      });
      await tx.auditLog.create({
        data: buildAuditRecord({
          entityType: 'RESOURCE_REQUEST_SHORTLIST',
          entityId: existing.id,
          action: 'DELETE',
          actorId,
          before: existing,
          justification: existing.notes,
          metadata: { resourceRequestId, employeeId },
        }),
      });

      return { success: true };
    });
  }
}
