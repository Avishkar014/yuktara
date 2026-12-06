import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthenticatedUser } from '../auth/auth.types';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { ApiErrorResponses, ApiUuidParam } from '../swagger/api-docs.helpers';
import { BEARER_AUTH_SCHEME } from '../swagger/openapi.config';
import {
  CreateLearningRecommendationDto,
  LearningRecommendationListQueryDto,
  SkillGapQueryDto,
  UpdateLearningRecommendationStatusDto,
} from './learning.dto';
import {
  LearningRecommendationListResponseDto,
  LearningRecommendationResponseDto,
  SkillGapAnalysisResponseDto,
} from './learning-response.dto';
import { LearningService } from './learning.service';
import { SkillGapService } from './skill-gap.service';

@ApiTags('Learning & Development')
@ApiBearerAuth(BEARER_AUTH_SCHEME)
@Controller('learning')
export class LearningController {
  constructor(
    private readonly service: LearningService,
    private readonly skillGapService: SkillGapService,
  ) {}

  @RequirePermissions(
    'learning.recommendations.read',
    'learning.recommendations.update-own',
  )
  @Get('skill-gaps/:employeeId')
  @ApiOperation({
    summary: 'Analyze an employee skill gap against project requirements',
  })
  @ApiUuidParam('employeeId', 'Employee UUID')
  @ApiResponse({ status: 200, type: SkillGapAnalysisResponseDto })
  @ApiErrorResponses([401, 403, 404])
  analyze(
    @Param('employeeId') employeeId: string,
    @Query() query: SkillGapQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.skillGapService.analyze(
      employeeId,
      user,
      query.resourceRequestId,
    );
  }

  @RequirePermissions('learning.recommendations.update-own')
  @Get('recommendations/my')
  @ApiOperation({
    summary: "List the caller's own learning recommendations",
  })
  @ApiResponse({ status: 200, type: LearningRecommendationListResponseDto })
  @ApiErrorResponses([401, 403])
  listOwn(
    @Query() query: LearningRecommendationListQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.listOwn(user, query);
  }

  @RequirePermissions('learning.recommendations.read')
  @Get('recommendations')
  @ApiOperation({
    summary: 'List learning recommendations for L&D management',
  })
  @ApiResponse({ status: 200, type: LearningRecommendationListResponseDto })
  @ApiErrorResponses([401, 403])
  list(
    @Query() query: LearningRecommendationListQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.list(user, query);
  }

  @RequirePermissions('learning.recommendations.manage')
  @Post('recommendations')
  @ApiOperation({
    summary: 'Assign a learning recommendation to an employee',
  })
  @ApiBody({ type: CreateLearningRecommendationDto })
  @ApiResponse({ status: 201, type: LearningRecommendationResponseDto })
  @ApiErrorResponses([400, 401, 403, 404, 409])
  create(
    @Body() body: CreateLearningRecommendationDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.create(body, user);
  }

  @RequirePermissions(
    'learning.recommendations.read',
    'learning.recommendations.update-own',
  )
  @Get('recommendations/:id')
  @ApiOperation({ summary: 'Get a learning recommendation' })
  @ApiUuidParam('id', 'Learning recommendation UUID')
  @ApiResponse({ status: 200, type: LearningRecommendationResponseDto })
  @ApiErrorResponses([401, 403, 404])
  get(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.get(id, user);
  }

  @RequirePermissions('learning.recommendations.update-own')
  @Patch('recommendations/:id/status')
  @ApiOperation({
    summary: 'Update an owned learning recommendation status and progress',
  })
  @ApiUuidParam('id', 'Learning recommendation UUID')
  @ApiBody({ type: UpdateLearningRecommendationStatusDto })
  @ApiResponse({ status: 200, type: LearningRecommendationResponseDto })
  @ApiErrorResponses([400, 401, 403, 404, 409])
  updateStatus(
    @Param('id') id: string,
    @Body() body: UpdateLearningRecommendationStatusDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.updateStatus(id, body, user);
  }
}
