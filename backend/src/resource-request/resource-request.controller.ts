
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
  DefaultValuePipe,
  ParseIntPipe,
} from '@nestjs/common';

import { ResourceRequestService } from './resource-request.service';
import { CreateResourceRequestDto } from './create-resource-request.dto';
import { UpdateResourceRequestDto } from './update-resource-request.dto';
import { AddMandatorySkillDto } from './add-mandatory-skill.dto';
import { AddPreferredSkillDto } from './add-preferred-skill.dto';
import { UpdateRequestSkillDto } from './update-request-skill.dto';
import { UpdateRequestStatusDto } from './update-request-status.dto';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthenticatedUser } from '../auth/auth.types';

@Controller('resource-requests')
export class ResourceRequestController {
  constructor(
    private readonly resourceRequestService: ResourceRequestService,
  ) {}

  @RequirePermissions('requests.manage')
  @Post()
  async createResourceRequest(
    @Body() body: CreateResourceRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.resourceRequestService.createResourceRequest(body, user.id);
  }

  @RequirePermissions('requests.read')
  @Get()
  async listResourceRequests(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
    @CurrentUser() user: AuthenticatedUser,
    @Query('projectId') projectId?: string,
    @Query('status') status?: string,
  ) {
    return this.resourceRequestService.listResourceRequests(
      page,
      limit,
      projectId,
      status,
      {
        requesterId: user.id,
        canReadAll: this.canReadAll(user),
      },
    );
  }

  @RequirePermissions('requests.read')
  @Get(':id')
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
  async updateResourceRequest(
    @Param('id') id: string,
    @Body() body: UpdateResourceRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.resourceRequestService.updateResourceRequest(id, body, user);
  }

  @RequirePermissions('requests.manage')
  @Post(':id/skills')
  async addMandatorySkill(
    @Param('id') id: string,
    @Body() body: AddMandatorySkillDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.resourceRequestService.addMandatorySkill(id, body, user);
  }

  @RequirePermissions('requests.manage')
  @Put(':id/skills/:skillId')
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
  async removeRequestSkill(
    @Param('id') id: string,
    @Param('skillId') skillId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.resourceRequestService.removeRequestSkill(id, skillId, true, user);
  }

  @RequirePermissions('requests.approve', 'requests.manage')
  @Patch(':id/status')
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
