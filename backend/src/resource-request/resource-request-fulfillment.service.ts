import {
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  ApprovalAction,
  NotificationType,
  Prisma,
  RequestStatus,
} from '@prisma/client';
import { buildAuditRecord } from '../audit/audit-record';

export interface FulfillmentReconciliationOptions {
  /**
   * Only release/cancellation operations may reverse a fulfilled request.
   * A completed allocation represents delivered work and must not reopen the
   * request automatically.
   */
  reverseWhenBelow?: boolean;
  reason?: string | null;
}

@Injectable()
export class ResourceRequestFulfillmentService {
  private readonly logger = new Logger(
    ResourceRequestFulfillmentService.name,
  );

  /**
   * Serializes fulfillment changes for a request. Callers must acquire the
   * employee lock first (when applicable), then this request lock, to keep a
   * consistent lock order across allocation mutations.
   */
  async lockRequest(
    tx: Prisma.TransactionClient,
    resourceRequestId: string,
  ) {
    await tx.$queryRaw`
      SELECT "id" FROM "ResourceRequest"
      WHERE "id" = ${resourceRequestId}
      FOR UPDATE
    `;
  }

  async reconcile(
    tx: Prisma.TransactionClient,
    resourceRequestId: string,
    actorId: string,
    options: FulfillmentReconciliationOptions = {},
  ) {
    try {
      await this.lockRequest(tx, resourceRequestId);

      const request = await tx.resourceRequest.findUnique({
        where: { id: resourceRequestId },
        select: {
          id: true,
          title: true,
          headcount: true,
          status: true,
          requesterId: true,
        },
      });

      if (!request) {
        throw new NotFoundException('Resource request not found');
      }

      const confirmedAllocations = await tx.allocation.findMany({
        where: {
          resourceRequestId,
          status: 'CONFIRMED',
        },
        select: { employeeId: true },
        distinct: ['employeeId'],
      });
      const confirmedEmployeeCount = confirmedAllocations.length;

      let targetStatus: RequestStatus | null = null;
      if (
        request.status === RequestStatus.APPROVED &&
        confirmedEmployeeCount >= request.headcount
      ) {
        targetStatus = RequestStatus.FULFILLED;
      } else if (
        options.reverseWhenBelow &&
        request.status === RequestStatus.FULFILLED &&
        confirmedEmployeeCount < request.headcount
      ) {
        targetStatus = RequestStatus.APPROVED;
      }

      if (!targetStatus) {
        return {
          changed: false,
          status: request.status,
          confirmedEmployeeCount,
          headcount: request.headcount,
        };
      }

      const actor = await tx.user.findUnique({
        where: { id: actorId },
        select: { id: true, displayName: true, email: true },
      });

      if (!actor) {
        throw new NotFoundException('Authenticated actor not found');
      }

      const updatedCount = await tx.resourceRequest.updateMany({
        where: { id: request.id, status: request.status },
        data: { status: targetStatus },
      });

      if (updatedCount.count !== 1) {
        throw new Error(
          'Resource request status changed while fulfillment was being reconciled',
        );
      }

      const fulfilled = targetStatus === RequestStatus.FULFILLED;
      const defaultComment = fulfilled
        ? `Confirmed allocations reached the required headcount of ${request.headcount}.`
        : `Confirmed allocations fell below the required headcount of ${request.headcount}.`;
      const comment = options.reason?.trim() || defaultComment;

      const history = await tx.approvalHistory.create({
        data: {
          resourceRequestId: request.id,
          previousStatus: request.status,
          newStatus: targetStatus,
          action: ApprovalAction.FULFILL,
          actorId: actor.id,
          actorDisplayName: actor.displayName,
          actorEmail: actor.email,
          comment,
        },
      });

      await tx.auditLog.create({
        data: buildAuditRecord({
          entityType: 'RESOURCE_REQUEST',
          entityId: request.id,
          action: fulfilled ? 'FULFILL' : 'FULFILL_REVERSED',
          actorId: actor.id,
          actorDisplayName: actor.displayName,
          before: {
            status: request.status,
            confirmedEmployeeCount,
            headcount: request.headcount,
          },
          after: {
            status: targetStatus,
            confirmedEmployeeCount,
            headcount: request.headcount,
          },
          justification: comment,
          metadata: {
            approvalHistoryId: history.id,
            confirmedEmployeeCount,
            headcount: request.headcount,
          },
        }),
      });

      if (request.requesterId) {
        const requester = await tx.user.findUnique({
          where: { id: request.requesterId },
          select: { id: true, status: true },
        });

        if (requester?.status === 'ACTIVE') {
          await tx.notification.create({
            data: {
              userId: requester.id,
              type: NotificationType.REQUEST_FULFILLED,
              title: fulfilled
                ? 'Resource request fulfilled'
                : 'Resource request fulfillment reversed',
              message: fulfilled
                ? `"${request.title}" has reached its required headcount.`
                : `"${request.title}" no longer has enough confirmed allocations and has returned to approved.`,
              resourceRequestId: request.id,
              approvalHistoryId: history.id,
            },
          });
        }
      }

      return {
        changed: true,
        status: targetStatus,
        confirmedEmployeeCount,
        headcount: request.headcount,
      };
    } catch (error) {
      this.logger.error(
        `Failed to reconcile fulfillment for resource request ${resourceRequestId}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw error;
    }
  }
}
