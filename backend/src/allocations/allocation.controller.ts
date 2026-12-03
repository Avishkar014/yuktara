import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { AllocationService } from './allocation.service';
import { MatchingService } from './matching.service';
import { CreateAllocationDto } from './create-allocation.dto';
import { UpdateAllocationDto } from './update-allocation.dto';
import { StatusUpdateDto } from './status-update.dto';
import { AllocationQueryDto } from './allocation-query.dto';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthenticatedUser } from '../auth/auth.types';

@Controller('allocations')
export class AllocationController {
  constructor(
    private readonly allocationService: AllocationService,
    private readonly matchingService: MatchingService,
  ) {}

  @RequirePermissions('allocations.read')
  @Get('matches/:resourceRequestId')
  async findMatches(
    @Param('resourceRequestId') resourceRequestId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    if (!this.canReadAll(user)) {
      throw new ForbiddenException(
        'Employee matching is restricted to workforce management roles',
      );
    }
    return this.matchingService.findCandidates(resourceRequestId);
  }

  @RequirePermissions('allocations.read')
  @Get()
  async listAllocations(
    @Query() query: AllocationQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.allocationService.listAllocations(query, {
      employeeId: user.employeeId,
      canReadAll: this.canReadAll(user),
    });
  }

  @RequirePermissions('allocations.read')
  @Get(':id')
  async getAllocation(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.allocationService.getAllocation(id, {
      employeeId: user.employeeId,
      canReadAll: this.canReadAll(user),
    });
  }

  @RequirePermissions('allocations.manage', 'allocations.initiate')
  @Post()
  async createAllocation(
    @Body() dto: CreateAllocationDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.allocationService.createAllocation(dto, user.id);
  }

  @RequirePermissions('allocations.manage')
  @Put(':id')
  async updateAllocation(
    @Param('id') id: string,
    @Body() dto: UpdateAllocationDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.allocationService.updateAllocation(id, dto, user.id);
  }

  @RequirePermissions('allocations.manage')
  @Patch(':id/status')
  async updateAllocationStatus(
    @Param('id') id: string,
    @Body() dto: StatusUpdateDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.allocationService.updateAllocationStatus(id, dto, user.id);
  }

  @RequirePermissions('allocations.manage')
  @Delete(':id')
  async cancelAllocation(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.allocationService.cancelAllocation(id, user.id);
  }

  private canReadAll(user: AuthenticatedUser) {
    return (
      user.roles.some((role) =>
        ['PROJECT_MANAGER', 'RESOURCE_MANAGER', 'ADMIN'].includes(role),
      ) || user.permissions.includes('allocations.manage')
    );
  }
}
