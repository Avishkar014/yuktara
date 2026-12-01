import { Controller, Get, Query } from '@nestjs/common';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { SkillsService } from './skills.service';

@Controller('skills')
export class SkillsController {
  constructor(private readonly skillsService: SkillsService) {}

  @RequirePermissions('skills.read')
  @Get()
  listSkills(@Query('category') category?: string) {
    return this.skillsService.listSkills(category);
  }
}
