import { Body, Controller, Get, Param, Put, Query } from '@nestjs/common';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthenticatedUser } from '../auth/auth.types';
import { AuditService } from './audit.service';
import { AuditQueryDto } from './audit-query.dto';
import { RetentionPolicyDto } from './retention-policy.dto';
import {
  AuditEventResponseDto,
  AuditLogListResponseDto,
  RetentionPolicyListResponseDto,
  RetentionPolicyResponseDto,
} from './audit-response.dto';
import {
  ApiBearerAuth,
  ApiBody,
  ApiParam,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ApiErrorResponses, ApiUuidParam } from '../swagger/api-docs.helpers';
import { BEARER_AUTH_SCHEME } from '../swagger/openapi.config';

// Audit records are read-only through the API: there are intentionally no
// update or delete endpoints, and the database rejects UPDATE/DELETE on
// "AuditLog" via an immutability trigger.
@ApiTags('Audit Logs')
@ApiBearerAuth(BEARER_AUTH_SCHEME)
@Controller('audit-logs')
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @RequirePermissions('audit.read')
  @Get()
  @ApiOperation({ summary: 'Query the immutable audit log (requires audit.read)' })
  @ApiResponse({
    status: 200,
    description: 'Paginated audit entries.',
    type: AuditLogListResponseDto,
  })
  @ApiErrorResponses()
  listAuditLogs(@Query() query: AuditQueryDto) {
    return this.auditService.listAuditLogs(query);
  }

  @RequirePermissions('audit.read')
  @Get('retention-policies')
  @ApiOperation({ summary: 'List audit retention policies (requires audit.read)' })
  @ApiResponse({
    status: 200,
    description: 'Retention policies per entity type.',
    type: RetentionPolicyListResponseDto,
  })
  @ApiErrorResponses()
  listRetentionPolicies() {
    return this.auditService.listRetentionPolicies();
  }

  @RequirePermissions('audit.read')
  @Put('retention-policies/:entityType')
  @ApiOperation({ summary: 'Upsert a retention policy (requires audit.read)' })
  @ApiParam({ name: 'entityType', description: 'Audited entity type, e.g. AuditLog' })
  @ApiBody({ type: RetentionPolicyDto })
  @ApiResponse({
    status: 200,
    description: 'The stored retention policy.',
    type: RetentionPolicyResponseDto,
  })
  @ApiErrorResponses()
  upsertRetentionPolicy(
    @Param('entityType') entityType: string,
    @Body() dto: RetentionPolicyDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.auditService.upsertRetentionPolicy(entityType, dto, user);
  }

  @RequirePermissions('audit.read')
  @Get(':id')
  @ApiOperation({ summary: 'Get a single audit entry (requires audit.read)' })
  @ApiUuidParam('id', 'Audit entry UUID')
  @ApiResponse({
    status: 200,
    description: 'The audit entry.',
    type: AuditEventResponseDto,
  })
  @ApiErrorResponses()
  getAuditLog(@Param('id') id: string) {
    return this.auditService.getAuditLog(id);
  }
}
