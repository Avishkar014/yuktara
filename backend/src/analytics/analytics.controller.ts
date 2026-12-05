import { Controller, Get, Query } from '@nestjs/common';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthenticatedUser } from '../auth/auth.types';
import { AnalyticsService } from './analytics.service';
import { DashboardQueryDto } from './dashboard-query.dto';
import {
  EmployeeDashboardResponseDto,
  MonthlyUtilizationResponseDto,
  WorkforceDashboardResponseDto,
} from './analytics-response.dto';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ApiErrorResponses } from '../swagger/api-docs.helpers';
import { BEARER_AUTH_SCHEME } from '../swagger/openapi.config';

@ApiTags('Analytics')
@ApiBearerAuth(BEARER_AUTH_SCHEME)
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @RequirePermissions('analytics.read')
  @Get('monthly-utilization')
  @ApiOperation({ summary: 'Monthly workforce utilization trend (requires analytics.read)' })
  @ApiResponse({
    status: 200,
    description: 'Monthly utilization data points.',
    type: MonthlyUtilizationResponseDto,
  })
  @ApiErrorResponses()
  getMonthlyUtilization() {
    return this.analyticsService.getMonthlyUtilization();
  }

  @RequirePermissions('analytics.read')
  @Get('workforce')
  @ApiOperation({ summary: 'Workforce dashboard (requires analytics.read)' })
  @ApiResponse({
    status: 200,
    description: 'Aggregated workforce metrics.',
    type: WorkforceDashboardResponseDto,
  })
  @ApiErrorResponses()
  getWorkforceDashboard(
    @Query() query: DashboardQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.analyticsService.getWorkforceDashboard(query, user);
  }

  @RequirePermissions('employees.read.own')
  @Get('employee')
  @ApiOperation({ summary: 'Personal employee dashboard (requires employees.read.own)' })
  @ApiResponse({
    status: 200,
    description: 'Dashboard scoped to the caller.',
    type: EmployeeDashboardResponseDto,
  })
  @ApiErrorResponses()
  getEmployeeDashboard(
    @Query() query: DashboardQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.analyticsService.getEmployeeDashboard(query, user);
  }
}
