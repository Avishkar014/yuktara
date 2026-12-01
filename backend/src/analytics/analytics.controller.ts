import { Controller, Get, Query } from '@nestjs/common';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthenticatedUser } from '../auth/auth.types';
import { AnalyticsService } from './analytics.service';
import { DashboardQueryDto } from './dashboard-query.dto';

@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @RequirePermissions('analytics.read')
  @Get('monthly-utilization')
  getMonthlyUtilization() {
    return this.analyticsService.getMonthlyUtilization();
  }

  @RequirePermissions('analytics.read')
  @Get('workforce')
  getWorkforceDashboard(
    @Query() query: DashboardQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.analyticsService.getWorkforceDashboard(query, user);
  }

  @RequirePermissions('employees.read.own')
  @Get('employee')
  getEmployeeDashboard(
    @Query() query: DashboardQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.analyticsService.getEmployeeDashboard(query, user);
  }
}
