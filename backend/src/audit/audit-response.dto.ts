import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** A single immutable audit-trail entry as returned by the API. */
export class AuditEventResponseDto {
  @ApiProperty({ format: 'uuid', example: '5f1c2a90-7b3d-4e8f-9a1b-2c3d4e5f6a7b' })
  id: string;

  @ApiProperty({ example: 'RESOURCE_REQUEST', description: 'Audited entity type, e.g. RESOURCE_REQUEST, ALLOCATION, USER' })
  entityType: string;

  @ApiProperty({ example: '8c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f', description: 'UUID of the affected entity' })
  entityId: string;

  @ApiProperty({ example: 'APPROVE', description: 'Action performed, e.g. CREATE, UPDATE, APPROVE, ASSIGN_ROLES' })
  action: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true, example: 'a3bb189e-8bf9-3888-9912-ace4e6543002' })
  actorId: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'Jane Doe' })
  actorDisplayName: string | null;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-05T10:15:30.000Z' })
  timestamp: Date;

  @ApiPropertyOptional({ nullable: true, example: '7f3c2a10-1b2c-4d5e-8f90-a1b2c3d4e5f6', description: 'Request correlation ID for log tracing' })
  correlationId: string | null;

  @ApiPropertyOptional({ nullable: true, example: '203.0.113.10' })
  ipAddress: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'Approved to meet project timeline' })
  justification: string | null;

  @ApiPropertyOptional({
    nullable: true,
    type: 'object',
    additionalProperties: true,
    description: 'Sanitized entity state before the change (sensitive keys redacted); null when not applicable',
  })
  before: Record<string, unknown> | null;

  @ApiPropertyOptional({
    nullable: true,
    type: 'object',
    additionalProperties: true,
    description: 'Sanitized entity state after the change (sensitive keys redacted); null when not applicable',
  })
  after: Record<string, unknown> | null;

  @ApiPropertyOptional({
    nullable: true,
    type: 'object',
    additionalProperties: true,
    description: 'Additional sanitized context recorded with the event',
  })
  metadata: Record<string, unknown> | null;
}

/** Paginated response for GET /audit-logs. */
export class AuditLogListResponseDto {
  @ApiProperty({ type: [AuditEventResponseDto] })
  data: AuditEventResponseDto[];

  @ApiProperty({ example: 1, minimum: 1, description: 'Current page number' })
  page: number;

  @ApiProperty({ example: 20, minimum: 1, maximum: 100, description: 'Page size actually applied' })
  limit: number;

  @ApiProperty({ example: 137, description: 'Total number of audit entries matching the filters' })
  total: number;

  @ApiProperty({ example: 7, description: 'Total number of pages for the applied page size' })
  totalPages: number;
}

/** Stored retention policy for an audited entity type. */
export class RetentionPolicyResponseDto {
  @ApiProperty({ example: 'AUDIT_RETENTION_POLICY' })
  entityType: string;

  @ApiProperty({ nullable: true, example: 365, minimum: 1, maximum: 36500, description: 'Retention in days; null means indefinite retention' })
  retentionDays: number | null;

  @ApiProperty({ example: 'Retain request history for one year for compliance audits' })
  reason: string;

  @ApiProperty({ format: 'uuid', nullable: true, example: 'a3bb189e-8bf9-3888-9912-ace4e6543002', description: 'User who last updated the policy' })
  updatedBy: string | null;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-05T10:15:30.000Z' })
  updatedAt: Date;
}

/** Response for GET /audit-logs/retention-policies. */
export class RetentionPolicyListResponseDto {
  @ApiProperty({ type: [RetentionPolicyResponseDto] })
  data: RetentionPolicyResponseDto[];

  @ApiProperty({
    example: false,
    description: 'Always false: retention values are declarative; no automated purge job deletes records',
  })
  automatedDeletion: boolean;
}
