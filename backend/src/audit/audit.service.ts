import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedUser } from '../auth/auth.types';
import { AuditQueryDto } from './audit-query.dto';
import { RetentionPolicyDto } from './retention-policy.dto';
import { buildAuditRecord, sanitizeAuditValue } from './audit-record';

export const AUDITED_ENTITY_TYPES = [
  'EMPLOYEE',
  'EMPLOYEE_SKILL',
  'CERTIFICATION',
  'RESOURCE_REQUEST',
  'RESOURCE_REQUEST_SKILL',
  'ALLOCATION',
  'USER',
  'USER_ROLE',
  'ROLE_PERMISSION',
  'AUTH_SESSION',
  'AUDIT_RETENTION_POLICY',
] as const;

function parseStoredJson(value: string | null): unknown {
  if (value === null || value === undefined) return null;
  try {
    return sanitizeAuditValue(JSON.parse(value));
  } catch {
    // Legacy or malformed payloads are never echoed raw.
    return { unparseable: true };
  }
}

function serializeAuditEvent(record: any) {
  return {
    id: record.id,
    entityType: record.entityType,
    entityId: record.entityId,
    action: record.action,
    actorId: record.actorId,
    actorDisplayName: record.actorDisplayName,
    timestamp:
      record.timestamp instanceof Date
        ? record.timestamp.toISOString()
        : record.timestamp,
    correlationId: record.correlationId,
    ipAddress: record.ipAddress,
    justification: record.justification,
    before: parseStoredJson(record.beforeValue),
    after: parseStoredJson(record.afterValue),
    metadata: record.metadata
      ? sanitizeAuditValue(record.metadata)
      : null,
  };
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async listAuditLogs(query: AuditQueryDto) {
    const page = Math.max(Number(query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);

    const where: Record<string, unknown> = {};
    if (query.entityType) where.entityType = query.entityType;
    if (query.entityId) where.entityId = query.entityId;
    if (query.action) where.action = query.action;
    if (query.actorId) where.actorId = query.actorId;
    if (query.correlationId) where.correlationId = query.correlationId;

    if (query.from || query.to) {
      const from = query.from ? new Date(query.from) : undefined;
      const to = query.to ? new Date(query.to) : undefined;
      if (
        (from && Number.isNaN(from.getTime())) ||
        (to && Number.isNaN(to.getTime()))
      ) {
        throw new BadRequestException('from and to must be valid ISO dates');
      }
      if (from && to && from > to) {
        throw new BadRequestException('from must be before or equal to to');
      }
      where.timestamp = {
        ...(from ? { gte: from } : {}),
        ...(to ? { lte: to } : {}),
      };
    }

    const [records, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({
        where,
        orderBy: [{ timestamp: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return {
      data: records.map(serializeAuditEvent),
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getAuditLog(id: string) {
    const record = await this.prisma.auditLog.findUnique({ where: { id } });
    if (!record) {
      throw new NotFoundException('Audit event not found');
    }
    return serializeAuditEvent(record);
  }

  async listRetentionPolicies() {
    const policies = await this.prisma.auditRetentionPolicy.findMany({
      orderBy: { entityType: 'asc' },
    });
    return {
      data: policies.map((policy) => ({
        entityType: policy.entityType,
        retentionDays: policy.retentionDays,
        reason: policy.reason,
        updatedBy: policy.updatedBy,
        updatedAt: policy.updatedAt,
      })),
      // Retention configuration is declarative only. No automated purge
      // job exists; records are never deleted based on these values.
      automatedDeletion: false,
    };
  }

  async upsertRetentionPolicy(
    entityType: string,
    dto: RetentionPolicyDto,
    actor: AuthenticatedUser,
  ) {
    if (!actor.roles.includes('ADMIN')) {
      throw new ForbiddenException(
        'Only administrators may configure audit retention policies',
      );
    }
    if (
      !AUDITED_ENTITY_TYPES.includes(
        entityType as (typeof AUDITED_ENTITY_TYPES)[number],
      )
    ) {
      throw new BadRequestException(
        `Unknown audit entity type. Allowed: ${AUDITED_ENTITY_TYPES.join(', ')}`,
      );
    }
    if (!dto.reason || dto.reason.trim().length < 10) {
      throw new BadRequestException(
        'A retention reason of at least 10 characters is required',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.auditRetentionPolicy.findUnique({
        where: { entityType },
      });

      const policy = await tx.auditRetentionPolicy.upsert({
        where: { entityType },
        create: {
          entityType,
          retentionDays: dto.retentionDays ?? null,
          reason: dto.reason.trim(),
          updatedBy: actor.id,
        },
        update: {
          retentionDays: dto.retentionDays ?? null,
          reason: dto.reason.trim(),
          updatedBy: actor.id,
        },
      });

      await tx.auditLog.create({
        data: buildAuditRecord({
          entityType: 'AUDIT_RETENTION_POLICY',
          entityId: policy.id,
          action: existing ? 'UPDATE' : 'CREATE',
          actorId: actor.id,
          actorDisplayName: actor.displayName,
          before: existing,
          after: policy,
          justification: dto.reason.trim(),
          metadata: { configuredEntityType: entityType },
        }),
      });

      return {
        entityType: policy.entityType,
        retentionDays: policy.retentionDays,
        reason: policy.reason,
        updatedBy: policy.updatedBy,
        updatedAt: policy.updatedAt,
      };
    });
  }
}
