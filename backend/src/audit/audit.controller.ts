import { Body, Controller, Get, Param, Put, Query } from '@nestjs/common';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthenticatedUser } from '../auth/auth.types';
import { AuditService } from './audit.service';
import { AuditQueryDto } from './audit-query.dto';
import { RetentionPolicyDto } from './retention-policy.dto';

// Audit records are read-only through the API: there are intentionally no
// update or delete endpoints, and the database rejects UPDATE/DELETE on
// "AuditLog" via an immutability trigger.
@Controller('audit-logs')
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @RequirePermissions('audit.read')
  @Get()
  listAuditLogs(@Query() query: AuditQueryDto) {
    return this.auditService.listAuditLogs(query);
  }

  @RequirePermissions('audit.read')
  @Get('retention-policies')
  listRetentionPolicies() {
    return this.auditService.listRetentionPolicies();
  }

  @RequirePermissions('audit.read')
  @Put('retention-policies/:entityType')
  upsertRetentionPolicy(
    @Param('entityType') entityType: string,
    @Body() dto: RetentionPolicyDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.auditService.upsertRetentionPolicy(entityType, dto, user);
  }

  @RequirePermissions('audit.read')
  @Get(':id')
  getAuditLog(@Param('id') id: string) {
    return this.auditService.getAuditLog(id);
  }
}
