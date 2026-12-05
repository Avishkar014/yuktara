import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { SkillsService } from './skills.service';
import { CreateSkillDto } from './dto/create-skill.dto';
import { UpdateSkillDto } from './dto/update-skill.dto';
import {
  SkillListResponseDto,
  SkillResponseDto,
} from './dto/skill-response.dto';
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

@ApiTags('Skills')
@ApiBearerAuth(BEARER_AUTH_SCHEME)
@Controller('skills')
export class SkillsController {
  constructor(private readonly skillsService: SkillsService) {}

  @RequirePermissions('skills.read')
  @Get()
  @ApiOperation({ summary: 'List skills, optionally filtered by category' })
  @ApiQuery({ name: 'category', required: false, description: 'Filter by skill category' })
  @ApiResponse({
    status: 200,
    description: 'List of skills.',
    type: SkillListResponseDto,
  })
  @ApiErrorResponses()
  listSkills(@Query('category') category?: string) {
    return this.skillsService.listSkills(category);
  }

  @RequirePermissions('skills.manage')
  @Post()
  @ApiOperation({ summary: 'Create a skill (requires skills.manage)' })
  @ApiBody({ type: CreateSkillDto })
  @ApiResponse({
    status: 201,
    description: 'The created skill.',
    type: SkillResponseDto,
  })
  @ApiErrorResponses()
  createSkill(@Body() dto: CreateSkillDto) {
    return this.skillsService.createSkill(dto);
  }

  @RequirePermissions('skills.manage')
  @Put(':id')
  @ApiOperation({ summary: 'Update a skill (requires skills.manage)' })
  @ApiUuidParam('id', 'Skill UUID')
  @ApiBody({ type: UpdateSkillDto })
  @ApiResponse({
    status: 200,
    description: 'The updated skill.',
    type: SkillResponseDto,
  })
  @ApiErrorResponses()
  updateSkill(@Param('id') id: string, @Body() dto: UpdateSkillDto) {
    return this.skillsService.updateSkill(id, dto);
  }
}
