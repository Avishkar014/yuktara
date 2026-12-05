import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { CreateProjectDto } from './create-project.dto';
import { UpdateProjectDto } from './update-project.dto';
import { ProjectsService } from './projects.service';
import {
  ProjectListResponseDto,
  ProjectResponseDto,
} from './project-response.dto';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ApiErrorResponses, ApiUuidParam } from '../swagger/api-docs.helpers';
import { BEARER_AUTH_SCHEME } from '../swagger/openapi.config';

@ApiTags('Projects')
@ApiBearerAuth(BEARER_AUTH_SCHEME)
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @RequirePermissions('projects.read')
  @Get()
  @ApiOperation({ summary: 'List projects, optionally filtered by status' })
  @ApiQuery({ name: 'status', required: false, description: 'Filter by project status' })
  @ApiResponse({
    status: 200,
    description: 'List of projects.',
    type: ProjectListResponseDto,
  })
  @ApiErrorResponses()
  listProjects(@Query('status') status?: string) {
    return this.projectsService.listProjects(status);
  }

  @RequirePermissions('projects.read')
  @Get(':id')
  @ApiOperation({ summary: 'Get a project by id' })
  @ApiUuidParam('id', 'Project UUID')
  @ApiResponse({
    status: 200,
    description: 'The project.',
    type: ProjectResponseDto,
  })
  @ApiErrorResponses()
  getProject(@Param('id') id: string) {
    return this.projectsService.getProject(id);
  }

  @RequirePermissions('projects.manage')
  @Post()
  @ApiOperation({ summary: 'Create a project (requires projects.manage)' })
  @ApiBody({ type: CreateProjectDto })
  @ApiResponse({
    status: 201,
    description: 'The created project.',
    type: ProjectResponseDto,
  })
  @ApiErrorResponses()
  createProject(@Body() body: CreateProjectDto) {
    return this.projectsService.createProject(body);
  }

  @RequirePermissions('projects.manage')
  @Put(':id')
  @ApiOperation({ summary: 'Update a project (requires projects.manage)' })
  @ApiUuidParam('id', 'Project UUID')
  @ApiBody({ type: UpdateProjectDto })
  @ApiResponse({
    status: 200,
    description: 'The updated project.',
    type: ProjectResponseDto,
  })
  @ApiErrorResponses()
  updateProject(@Param('id') id: string, @Body() body: UpdateProjectDto) {
    return this.projectsService.updateProject(id, body);
  }
}
