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
import { AutoAllocationService } from './auto-allocation.service';
import { ConfirmAutoAllocationDto } from './auto-allocation.dto';
import { CreateAllocationDto } from './create-allocation.dto';
import { UpdateAllocationDto } from './update-allocation.dto';
import { StatusUpdateDto } from './status-update.dto';
import { AllocationQueryDto } from './allocation-query.dto';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthenticatedUser } from '../auth/auth.types';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ApiErrorResponses, ApiUuidParam } from '../swagger/api-docs.helpers';
import { BEARER_AUTH_SCHEME } from '../swagger/openapi.config';
import {
  AllocationDetailResponseDto,
  AllocationListResponseDto,
  AllocationResponseDto,
  AutoAllocationRecommendationDto,
  AutoAllocationResultDto,
  AutoAllocationDecisionDto,
  MatchingResponseDto,
} from './allocation-response.dto';

@ApiTags('Allocations')
@ApiBearerAuth(BEARER_AUTH_SCHEME)
@Controller('allocations')
export class AllocationController {
  constructor(
    private readonly allocationService: AllocationService,
    private readonly matchingService: MatchingService,
    private readonly autoAllocationService: AutoAllocationService,
  ) {}

  @RequirePermissions('allocations.read')
  @Get('matches/:resourceRequestId')
  @ApiOperation({
    summary: 'Run the matching engine for a resource request',
    description:
      'Requires allocations.read; workforce-management roles only (403 otherwise). ' +
      'Scores candidates across the BRD matching factors and weights.',
  })
  @ApiUuidParam('resourceRequestId', 'Resource request UUID')
  @ApiResponse({
    status: 200,
    description: 'Ranked candidate matches with scores.',
    type: MatchingResponseDto,
  })
  @ApiErrorResponses()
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
  @ApiOperation({ summary: 'List allocations with filters and pagination' })
  @ApiResponse({
    status: 200,
    description: 'Paginated allocations.',
    type: AllocationListResponseDto,
  })
  @ApiErrorResponses()
  async listAllocations(
    @Query() query: AllocationQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.allocationService.listAllocations(query, {
      employeeId: user.employeeId,
      canReadAll: this.canReadAll(user),
    });
  }

  @RequirePermissions('allocations.manage')
  @Post('auto-recommendations/:resourceRequestId')
  @ApiOperation({
    summary: 'Generate ranked auto-allocation recommendations',
    description:
      'Requires allocations.manage. Reuses the weighted matching engine and excludes candidates who fail mandatory skill, certification, employment-date or capacity safeguards.',
  })
  @ApiUuidParam('resourceRequestId', 'Resource request UUID')
  @ApiResponse({
    status: 201,
    description: 'Ranked eligible candidates and remaining headcount.',
    type: AutoAllocationRecommendationDto,
  })
  @ApiErrorResponses([400, 401, 403, 404])
  async generateAutoAllocationRecommendations(
    @Param('resourceRequestId') resourceRequestId: string,
  ) {
    return this.autoAllocationService.generateRecommendations(resourceRequestId);
  }

  @RequirePermissions('allocations.manage')
  @Post('auto-recommendations/:resourceRequestId/confirm')
  @ApiOperation({
    summary: 'Confirm selected auto-allocation candidates',
    description:
      'Requires allocations.manage. Revalidates eligibility and capacity in a transaction before creating confirmed allocations.',
  })
  @ApiUuidParam('resourceRequestId', 'Resource request UUID')
  @ApiBody({ type: ConfirmAutoAllocationDto })
  @ApiResponse({
    status: 201,
    description: 'Confirmed allocations and partial-fulfillment summary.',
    type: AutoAllocationResultDto,
  })
  @ApiErrorResponses([400, 401, 403, 404, 409])
  async confirmAutoAllocation(
    @Param('resourceRequestId') resourceRequestId: string,
    @Body() dto: ConfirmAutoAllocationDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.autoAllocationService.confirm(
      resourceRequestId,
      dto,
      user.id,
    );
  }

  @RequirePermissions('allocations.read')
  @Get('auto-recommendations/:resourceRequestId/decisions')
  @ApiOperation({ summary: 'List auto-allocation decision history' })
  @ApiUuidParam('resourceRequestId', 'Resource request UUID')
  @ApiResponse({
    status: 200,
    description: 'Auto-allocation decision history.',
    type: [AutoAllocationDecisionDto],
  })
  @ApiErrorResponses([401, 403, 404])
  async listAutoAllocationDecisions(
    @Param('resourceRequestId') resourceRequestId: string,
  ) {
    return this.autoAllocationService.listDecisions(resourceRequestId);
  }

  @RequirePermissions('allocations.read')
  @Get(':id')
  @ApiOperation({ summary: 'Get an allocation by id' })
  @ApiUuidParam('id', 'Allocation UUID')
  @ApiResponse({
    status: 200,
    description: 'The allocation with history and audit entries.',
    type: AllocationDetailResponseDto,
  })
  @ApiErrorResponses()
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
  @ApiOperation({ summary: 'Create an allocation (requires allocations.manage or allocations.initiate)' })
  @ApiBody({ type: CreateAllocationDto })
  @ApiResponse({
    status: 201,
    description: 'The created allocation.',
    type: AllocationResponseDto,
  })
  @ApiErrorResponses([400, 401, 403, 404, 409])
  async createAllocation(
    @Body() dto: CreateAllocationDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.allocationService.createAllocation(dto, user.id);
  }

  @RequirePermissions('allocations.manage')
  @Put(':id')
  @ApiOperation({ summary: 'Update an allocation (requires allocations.manage)' })
  @ApiUuidParam('id', 'Allocation UUID')
  @ApiBody({ type: UpdateAllocationDto })
  @ApiResponse({
    status: 200,
    description: 'The updated allocation.',
    type: AllocationResponseDto,
  })
  @ApiErrorResponses()
  async updateAllocation(
    @Param('id') id: string,
    @Body() dto: UpdateAllocationDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.allocationService.updateAllocation(id, dto, user.id);
  }

  @RequirePermissions('allocations.manage')
  @Patch(':id/status')
  @ApiOperation({ summary: 'Transition an allocation status (requires allocations.manage)' })
  @ApiUuidParam('id', 'Allocation UUID')
  @ApiBody({ type: StatusUpdateDto })
  @ApiResponse({
    status: 200,
    description: 'The updated allocation.',
    type: AllocationResponseDto,
  })
  @ApiErrorResponses([400, 401, 403, 404, 409])
  async updateAllocationStatus(
    @Param('id') id: string,
    @Body() dto: StatusUpdateDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.allocationService.updateAllocationStatus(id, dto, user.id);
  }

  @RequirePermissions('allocations.manage')
  @Delete(':id')
  @ApiOperation({ summary: 'Cancel an allocation (requires allocations.manage)' })
  @ApiUuidParam('id', 'Allocation UUID')
  @ApiResponse({
    status: 200,
    description: 'The cancelled allocation.',
    type: AllocationResponseDto,
  })
  @ApiErrorResponses()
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
