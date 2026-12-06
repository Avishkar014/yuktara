import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { MatchingService } from './matching.service';
import { AllocationService } from './allocation.service';
import { ConfirmAutoAllocationDto } from './auto-allocation.dto';
import { ResourceRequestFulfillmentService } from '../resource-request/resource-request-fulfillment.service';
import { buildAuditRecord } from '../audit/audit-record';

@Injectable()
export class AutoAllocationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly matchingService: MatchingService,
    private readonly allocationService: AllocationService,
    private readonly fulfillmentService: ResourceRequestFulfillmentService,
  ) {}

  async generateRecommendations(resourceRequestId: string) {
    const request = await this.prisma.resourceRequest.findUnique({
      where: { id: resourceRequestId },
      select: {
        id: true,
        title: true,
        projectId: true,
        headcount: true,
        status: true,
        allocationPercentage: true,
        dateRangeStart: true,
        dateRangeEnd: true,
        allocations: {
          where: { status: { in: ['PENDING', 'CONFIRMED'] } },
          select: { employeeId: true },
          distinct: ['employeeId'],
        },
      },
    });

    if (!request) throw new NotFoundException('Resource request not found');
    if (request.status !== 'APPROVED') {
      throw new BadRequestException(
        'Auto-allocation recommendations are only available for approved resource requests',
      );
    }

    const remainingPositions = Math.max(
      0,
      request.headcount - request.allocations.length,
    );
    const { candidates } = await this.matchingService.findCandidates(
      resourceRequestId,
    );
    const eligibleCandidates = candidates.filter(
      (candidate) =>
        candidate.eligible &&
        candidate.employmentDateEligible &&
        !candidate.alreadyAllocated,
    );

    return {
      resourceRequestId,
      requestedHeadcount: request.headcount,
      remainingPositions,
      activeAllocationCount: request.allocations.length,
      eligibleCandidateCount: eligibleCandidates.length,
      unfilledEligiblePositions: Math.max(
        0,
        remainingPositions - eligibleCandidates.length,
      ),
      message:
        eligibleCandidates.length === 0
          ? 'No eligible candidates are available. Review mandatory skills, certification validity, employment dates and capacity.'
          : `Ranked ${eligibleCandidates.length} eligible candidate(s) for ${remainingPositions} remaining position(s).`,
      candidates: eligibleCandidates.map((candidate, index) => ({
        ...candidate,
        rank: index + 1,
        recommended: index < remainingPositions,
        allocationPercentage: request.allocationPercentage,
      })),
    };
  }

  async confirm(
    resourceRequestId: string,
    dto: ConfirmAutoAllocationDto,
    actorId: string,
  ) {
    const selectedIds = dto.selectedCandidates.map(
      (candidate) => candidate.employeeId,
    );
    if (new Set(selectedIds).size !== selectedIds.length) {
      throw new BadRequestException(
        'An employee can be selected only once in an auto-allocation decision',
      );
    }

    const result = await this.prisma.$transaction(async (tx: any) => {
      const sortedEmployeeIds = [...selectedIds].sort();
      for (const employeeId of sortedEmployeeIds) {
        await tx.$queryRaw`
          SELECT "id" FROM "Employee"
          WHERE "id" = ${employeeId}
          FOR UPDATE
        `;
      }
      await this.fulfillmentService.lockRequest(tx, resourceRequestId);

      const request = await tx.resourceRequest.findUnique({
        where: { id: resourceRequestId },
        select: {
          id: true,
          title: true,
          projectId: true,
          headcount: true,
          status: true,
          allocationPercentage: true,
          dateRangeStart: true,
          dateRangeEnd: true,
          allocations: {
            where: { status: { in: ['PENDING', 'CONFIRMED'] } },
            select: { employeeId: true },
            distinct: ['employeeId'],
          },
        },
      });

      if (!request) throw new NotFoundException('Resource request not found');
      if (request.status !== 'APPROVED') {
        throw new BadRequestException(
          'Only approved resource requests can be auto-allocated',
        );
      }

      const remainingPositions = Math.max(
        0,
        request.headcount - request.allocations.length,
      );
      if (selectedIds.length === 0) {
        throw new BadRequestException(
          'Select at least one candidate to create allocations',
        );
      }
      if (selectedIds.length > remainingPositions) {
        throw new ConflictException(
          `Only ${remainingPositions} position(s) remain for this resource request`,
        );
      }

      const { candidates } = await this.matchingService.findCandidates(
        resourceRequestId,
        tx,
      );
      const candidateByEmployeeId = new Map(
        candidates.map((candidate) => [candidate.employee.id, candidate]),
      );
      const selectedCandidates = dto.selectedCandidates.map((selection) => {
        const candidate = candidateByEmployeeId.get(selection.employeeId);
        if (
          !candidate ||
          !candidate.eligible ||
          !candidate.employmentDateEligible ||
          candidate.alreadyAllocated
        ) {
          throw new ConflictException(
            `Employee ${selection.employeeId} is no longer eligible for this resource request`,
          );
        }
        return { selection, candidate };
      });

      const created: Array<{
        allocation: any;
        historyId: string;
      }> = [];
      for (const { selection, candidate } of selectedCandidates) {
        const percentage =
          selection.allocationPercentage ?? request.allocationPercentage;
        const createdAllocation = await this.allocationService.createAllocationInTransaction(
          tx,
          {
            employeeId: selection.employeeId,
            projectId: request.projectId,
            resourceRequestId,
            allocationPercentage: percentage,
            startDate: request.dateRangeStart,
            endDate: request.dateRangeEnd,
            notes:
              selection.notes ??
              dto.notes ??
              'Confirmed by Resource Manager through auto-allocation.',
          },
          actorId,
          {
            locksAcquired: true,
            initialStatus: 'CONFIRMED',
            reason:
              dto.notes ??
              'Confirmed by Resource Manager through auto-allocation.',
          },
        );
        created.push(createdAllocation);
      }

      const allocationIds = created.map((item) => item.allocation.id);
      const decision = await tx.autoAllocationDecision.create({
        data: {
          resourceRequestId,
          actorId,
          selectedEmployeeIds: selectedIds,
          allocationIds,
          candidateScores: selectedCandidates.map(
            ({ selection, candidate }) => ({
              employeeId: selection.employeeId,
              score: candidate.score,
              criteria: candidate.criteria,
              allocationPercentage:
                selection.allocationPercentage ??
                request.allocationPercentage,
            }),
          ) as Prisma.InputJsonValue,
          requestedHeadcount: request.headcount,
          remainingPositions,
          createdAllocationCount: created.length,
          unfilledPositions: Math.max(
            0,
            remainingPositions - created.length,
          ),
          notes: dto.notes ?? null,
        },
      });

      await tx.auditLog.create({
        data: buildAuditRecord({
          entityType: 'RESOURCE_REQUEST',
          entityId: resourceRequestId,
          action: 'AUTO_ALLOCATION_DECISION',
          actorId,
          before: {
            activeAllocationCount: request.allocations.length,
            remainingPositions,
          },
          after: {
            decisionId: decision.id,
            selectedEmployeeIds: selectedIds,
            allocationIds,
            createdAllocationCount: created.length,
            unfilledPositions: Math.max(
              0,
              remainingPositions - created.length,
            ),
          },
          justification: dto.notes ?? null,
          metadata: { decisionId: decision.id },
        }),
      });

      const fulfillment = await this.fulfillmentService.reconcile(
        tx,
        resourceRequestId,
        actorId,
        {
          reason:
            dto.notes ??
            'Resource Manager confirmed auto-allocation recommendations.',
        },
      );

      return {
        decision,
        created,
        request,
        remainingPositions,
        fulfillment,
      };
    });

    await Promise.allSettled(
      result.created.map((item) =>
        this.allocationService.notifyAllocationCreated(
          item.allocation.employeeId,
          item.historyId,
        ),
      ),
    );

    return {
      decisionId: result.decision.id,
      resourceRequestId,
      createdAllocationCount: result.created.length,
      unfilledPositions: Math.max(
        0,
        result.remainingPositions - result.created.length,
      ),
      allocations: result.created.map((item) => item.allocation),
      requestStatus: result.fulfillment.status,
      message:
        result.created.length < result.remainingPositions
          ? `${result.created.length} allocation(s) confirmed with ${Math.max(
              0,
              result.remainingPositions - result.created.length,
            )} position(s) unfilled.`
          : 'All remaining positions were confirmed.',
    };
  }

  async listDecisions(resourceRequestId: string) {
    const request = await this.prisma.resourceRequest.findUnique({
      where: { id: resourceRequestId },
      select: { id: true },
    });
    if (!request) throw new NotFoundException('Resource request not found');

    return this.prisma.autoAllocationDecision.findMany({
      where: { resourceRequestId },
      include: {
        actor: {
          select: { id: true, displayName: true, email: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
