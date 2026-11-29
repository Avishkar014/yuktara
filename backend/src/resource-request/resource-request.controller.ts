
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

@Controller('resource-requests')
export class ResourceRequestController {
  constructor(
    private readonly resourceRequestService: ResourceRequestService,
  ) {}

  @Post()
  async createResourceRequest(@Body() body: CreateResourceRequestDto) {
    return this.resourceRequestService.createResourceRequest(body);
  }

  @Get()
  async listResourceRequests(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
    @Query('projectId') projectId?: string,
    @Query('status') status?: string,
  ) {
    return this.resourceRequestService.listResourceRequests(
      page,
      limit,
      projectId,
      status,
    );
  }

  @Get(':id')
  async getResourceRequest(@Param('id') id: string) {
    return this.resourceRequestService.getResourceRequest(id);
  }

  @Put(':id')
  async updateResourceRequest(
    @Param('id') id: string,
    @Body() body: UpdateResourceRequestDto,
  ) {
    return this.resourceRequestService.updateResourceRequest(id, body);
  }

  @Post(':id/skills')
  async addMandatorySkill(
    @Param('id') id: string,
    @Body() body: AddMandatorySkillDto,
  ) {
    return this.resourceRequestService.addMandatorySkill(id, body);
  }

  @Put(':id/skills/:skillId')
  async updateRequestSkill(
    @Param('id') id: string,
    @Param('skillId') skillId: string,
    @Body() body: UpdateRequestSkillDto,
  ) {
    return this.resourceRequestService.updateRequestSkill(
      id,
      skillId,
      body,
    );
  }

  @Delete(':id/skills/:skillId')
  async removeRequestSkill(
    @Param('id') id: string,
    @Param('skillId') skillId: string,
  ) {
    return this.resourceRequestService.removeRequestSkill(id, skillId, true);
  }

  @Patch(':id/status')
  async updateStatus(
    @Param('id') id: string,
    @Body('status') status: string,
  ) {
    return this.resourceRequestService.updateResourceRequest(
      id,
      { status } as any,
    );
  }
}
