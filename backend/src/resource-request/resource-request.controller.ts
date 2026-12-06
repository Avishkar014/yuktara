
import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Patch,
  Body,
  Param,
  Query,
} from '@nestjs/common';

import { ResourceRequestService } from './resource-request.service';
import { CreateResourceRequestDto } from './create-resource-request.dto';
import { UpdateResourceRequestDto } from './update-resource-request.dto';
import { AddMandatorySkillDto } from './add-mandatory-skill.dto';
import { AddPreferredSkillDto } from './add-preferred-skill.dto';
import { UpdateRequestSkillDto } from './update-request-skill.dto';
import { UpdateRequestStatusDto } from './update-request-status.dto';
import { UpdateResourceRequestInterviewDto } from './update-resource-request-interview.dto';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthenticatedUser } from '../auth/auth.types';
import { ResourceRequestListQueryDto } from './resource-request-list-query.dto';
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
  ApprovalHistoryResponseDto,
  ResourceRequestDetailResponseDto,
  ResourceRequestListResponseDto,
  ResourceRequestResponseDto,
  ResourceRequestSkillRequirementDto,
  ResourceRequestSkillRemovalResponseDto,
  ResourceRequestStatusResponseDto,
  ResourceRequestInterviewResponseDto,
  ResourceRequestExpirySweepResponseDto,
} from './resource-request-response.dto';

@ApiTags('Resource Requests')
@ApiBearerAuth(BEARER_AUTH_SCHEME)
@Controller('resource-requests')
export class ResourceRequestController {
  constructor(
    private readonly resourceRequestService: ResourceRequestService,
  ) {}

  @RequirePermissions('requests.manage')
  @Post()
  @ApiOperation({ summary: 'Create a resource request (requires requests.manage)' })
  @ApiBody({ type: CreateResourceRequestDto })
  @ApiResponse({
    status: 201,
    description: 'The created resource request.',
    type: ResourceRequestResponseDto,
  })
  @ApiErrorResponses([400, 401, 403, 404])
  async createResourceRequest(
    @Body() body: CreateResourceRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.resourceRequestService.createResourceRequest(body, user.id);
  }

  @RequirePermissions('requests.read')
  @Get()
  @ApiOperation({ summary: 'List resource requests (paginated, filtered)' })
  @ApiResponse({
    status: 200,
    description: 'Paginated resource requests.',
    type: ResourceRequestListResponseDto,
  })
  @ApiErrorResponses()
  async listResourceRequests(
    @Query() query: ResourceRequestListQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.resourceRequestService.listResourceRequests(
      query.page,
      query.limit,
      query.projectId,
      query.status,
      {
        requesterId: user.id,
        canReadAll: this.canReadAll(user),
      },
    );
  }

  @RequirePermissions('requests.approve')
  @Post('expire-overdue')
  @ApiOperation({
    summary: 'Expire eligible overdue resource requests (requires requests.approve)',
  })
  @ApiResponse({
    status: 201,
    description: 'The idempotent expiry sweep result.',
    type: ResourceRequestExpirySweepResponseDto,
  })
  @ApiErrorResponses([401, 403])
  async expireOverdueRequests(@CurrentUser() user: AuthenticatedUser) {
    return this.resourceRequestService.expireOverdueRequests(user);
  }

  @RequirePermissions('requests.read')
  @Get(':id')
  @ApiOperation({ summary: 'Get a resource request by id' })
  @ApiUuidParam('id', 'Resource request UUID')
  @ApiResponse({
    status: 200,
    description: 'The resource request with skills.',
    type: ResourceRequestDetailResponseDto,
  })
  @ApiErrorResponses()
  async getResourceRequest(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.resourceRequestService.getResourceRequest(id, {
      requesterId: user.id,
      canReadAll: this.canReadAll(user),
    });
  }

  @RequirePermissions('requests.read')
  @Get(':id/approvals')
  @ApiOperation({ summary: 'Get approval history for a resource request' })
  @ApiUuidParam('id', 'Resource request UUID')
  @ApiResponse({
    status: 200,
    description: 'Approval history entries.',
    type: [ApprovalHistoryResponseDto],
  })
  @ApiErrorResponses()
  async getApprovalHistory(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.resourceRequestService.getApprovalHistory(id, {
      requesterId: user.id,
      canReadAll: this.canReadAll(user),
    });
  }

  @RequirePermissions('requests.manage')
  @Put(':id')
  @ApiOperation({ summary: 'Update a resource request (requires requests.manage)' })
  @ApiUuidParam('id', 'Resource request UUID')
  @ApiBody({ type: UpdateResourceRequestDto })
  @ApiResponse({
    status: 200,
    description: 'The updated resource request.',
    type: ResourceRequestResponseDto,
  })
  @ApiErrorResponses()
  async updateResourceRequest(
    @Param('id') id: string,
    @Body() body: UpdateResourceRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.resourceRequestService.updateResourceRequest(id, body, user);
  }

  @RequirePermissions('requests.manage')
  @Patch(':id/interview')
  @ApiOperation({
    summary: 'Update the customer interview workflow for a resource request',
  })
  @ApiUuidParam('id', 'Resource request UUID')
  @ApiBody({ type: UpdateResourceRequestInterviewDto })
  @ApiResponse({
    status: 200,
    description: 'The updated resource request.',
    type: ResourceRequestInterviewResponseDto,
  })
  @ApiErrorResponses([400, 401, 403, 404, 409])
  async updateInterview(
    @Param('id') id: string,
    @Body() body: UpdateResourceRequestInterviewDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.resourceRequestService.updateInterview(id, body, user);
  }

  @RequirePermissions('requests.manage')
  @Post(':id/skills')
  @ApiOperation({ summary: 'Add a skill requirement to a request (requires requests.manage)' })
  @ApiUuidParam('id', 'Resource request UUID')
  @ApiBody({ type: AddMandatorySkillDto })
  @ApiResponse({
    status: 201,
    description: 'The added skill requirement.',
    type: ResourceRequestSkillRequirementDto,
  })
  @ApiErrorResponses([400, 401, 403, 404, 409])
  async addMandatorySkill(
    @Param('id') id: string,
    @Body() body: AddMandatorySkillDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.resourceRequestService.addMandatorySkill(id, body, user);
  }

  @RequirePermissions('requests.manage')
  @Put(':id/skills/:skillId')
  @ApiOperation({ summary: 'Update a skill requirement (requires requests.manage)' })
  @ApiUuidParam('id', 'Resource request UUID')
  @ApiUuidParam('skillId', 'Skill UUID')
  @ApiBody({ type: UpdateRequestSkillDto })
  @ApiResponse({
    status: 200,
    description: 'The updated skill requirement.',
    type: ResourceRequestSkillRequirementDto,
  })
  @ApiErrorResponses()
  async updateRequestSkill(
    @Param('id') id: string,
    @Param('skillId') skillId: string,
    @Body() body: UpdateRequestSkillDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.resourceRequestService.updateRequestSkill(
      id,
      skillId,
      body,
      user,
    );
  }

  @RequirePermissions('requests.manage')
  @Delete(':id/skills/:skillId')
  @ApiOperation({ summary: 'Remove a skill requirement (requires requests.manage)' })
  @ApiUuidParam('id', 'Resource request UUID')
  @ApiUuidParam('skillId', 'Skill UUID')
  @ApiResponse({
    status: 200,
    description: 'Removal result.',
    type: ResourceRequestSkillRemovalResponseDto,
  })
  @ApiErrorResponses()
  async removeRequestSkill(
    @Param('id') id: string,
    @Param('skillId') skillId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.resourceRequestService.removeRequestSkill(id, skillId, true, user);
  }

  @RequirePermissions('requests.approve', 'requests.manage')
  @Patch(':id/status')
  @ApiOperation({
    summary: 'Approve or reject a resource request (requires requests.approve or requests.manage)',
  })
  @ApiUuidParam('id', 'Resource request UUID')
  @ApiBody({ type: UpdateRequestStatusDto })
  @ApiResponse({
    status: 200,
    description: 'The request with its new status.',
    type: ResourceRequestStatusResponseDto,
  })
  @ApiErrorResponses([400, 401, 403, 404, 409])
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateRequestStatusDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.resourceRequestService.updateResourceRequestStatus(
      id,
      dto,
      user,
    );
  }

  private canReadAll(user: AuthenticatedUser) {
    return (
      user.roles.some((role) =>
        ['PROJECT_MANAGER', 'RESOURCE_MANAGER', 'ADMIN'].includes(role),
      ) ||
      user.permissions.includes('requests.manage') ||
      user.permissions.includes('requests.approve')
    );
  }
}
