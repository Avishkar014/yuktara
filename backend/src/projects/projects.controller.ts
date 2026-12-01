import { Controller, Get, Query } from '@nestjs/common';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { ProjectsService } from './projects.service';

@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @RequirePermissions('projects.read')
  @Get()
  listProjects(@Query('status') status?: string) {
    return this.projectsService.listProjects(status);
  }
}
