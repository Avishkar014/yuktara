import { getRequestContext } from '../common/request-context';
import { Prisma } from '@prisma/client';

const SENSITIVE_KEY =
  /(password|passwd|secret|token|hash|authorization|cookie|credential|apikey|api_key)/i;

const MAX_DEPTH = 6;
const MAX_STRING_LENGTH = 2000;
const MAX_ARRAY_LENGTH = 50;

export function sanitizeAuditValue(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return null;
  if (depth > MAX_DEPTH) return '[truncated]';
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) {
    return value
      .slice(0, MAX_ARRAY_LENGTH)
      .map((item) => sanitizeAuditValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      result[key] = SENSITIVE_KEY.test(key)
        ? '[redacted]'
        : sanitizeAuditValue(entry, depth + 1);
    }
    return result;
  }
  if (typeof value === 'string' && value.length > MAX_STRING_LENGTH) {
    return `${value.slice(0, MAX_STRING_LENGTH)}[truncated]`;
  }
  return value;
}

export interface AuditEventInput {
  entityType: string;
  entityId: string;
  action: string;
  actorId?: string | null;
  actorDisplayName?: string | null;
  before?: unknown;
  after?: unknown;
  justification?: string | null;
  metadata?: Record<string, unknown> | null;
}

/**
 * Builds the AuditLog create payload. Before/after values are stored as
 * structured JSON (serialized into the existing TEXT columns), sensitive
 * keys are redacted, and IP/correlation come from the trusted server-side
 * request context — never from client-supplied fields.
 */
export function buildAuditRecord(event: AuditEventInput) {
  const context = getRequestContext();
  return {
    entityType: event.entityType,
    entityId: event.entityId,
    action: event.action,
    actorId: event.actorId ?? null,
    actorDisplayName: event.actorDisplayName ?? null,
    beforeValue:
      event.before === null || event.before === undefined
        ? null
        : JSON.stringify(sanitizeAuditValue(event.before)),
    afterValue:
      event.after === null || event.after === undefined
        ? null
        : JSON.stringify(sanitizeAuditValue(event.after)),
    ipAddress: context?.ipAddress ?? null,
    correlationId: context?.correlationId ?? null,
    justification: event.justification?.trim() || null,
    ...(event.metadata
      ? {
          metadata: sanitizeAuditValue(
            event.metadata,
          ) as Prisma.InputJsonValue,
        }
      : {}),
  };
}
