import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  LearningRecommendationStatus,
  SkillGapSeverity,
} from '@prisma/client';

export class LearningEmployeeDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  employeeNumber: string;

  @ApiProperty()
  firstName: string;

  @ApiProperty()
  lastName: string;

  @ApiProperty({ format: 'email' })
  email: string;
}

export class LearningSkillDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  category: string;
}

export class LearningRecommendationResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  employeeId: string;

  @ApiProperty({ format: 'uuid' })
  skillId: string;

  @ApiProperty({ minimum: 0, maximum: 5 })
  currentProficiency: number;

  @ApiProperty({ minimum: 1, maximum: 5 })
  targetProficiency: number;

  @ApiProperty()
  recommendedActivity: string;

  @ApiProperty()
  provider: string;

  @ApiPropertyOptional({ nullable: true })
  resourceUrl?: string | null;

  @ApiProperty()
  estimatedHours: number;

  @ApiProperty({ minimum: 1, maximum: 5 })
  priority: number;

  @ApiProperty({ minimum: 0, maximum: 100 })
  progressPercentage: number;

  @ApiProperty({
    enum: LearningRecommendationStatus,
    enumName: 'LearningRecommendationStatus',
  })
  status: LearningRecommendationStatus;

  @ApiPropertyOptional({ format: 'date-time', nullable: true })
  targetCompletionDate?: string | null;

  @ApiProperty({ enum: SkillGapSeverity, enumName: 'SkillGapSeverity' })
  gapSeverity: SkillGapSeverity;

  @ApiProperty()
  gapExplanation: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  sourceResourceRequestId?: string | null;

  @ApiProperty({ format: 'uuid' })
  assignedById: string;

  @ApiProperty({ format: 'date-time' })
  createdAt: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt: string;

  @ApiProperty({ type: LearningEmployeeDto })
  employee: LearningEmployeeDto;

  @ApiProperty({ type: LearningSkillDto })
  skill: LearningSkillDto;

  @ApiProperty({ type: LearningEmployeeDto })
  assignedBy: {
    id: string;
    displayName: string;
    email: string;
  };

  @ApiPropertyOptional({ nullable: true })
  sourceResourceRequest?: {
    id: string;
    title: string;
    project: { id: string; name: string };
  } | null;
}

export class LearningRecommendationListResponseDto {
  @ApiProperty({ type: [LearningRecommendationResponseDto] })
  data: LearningRecommendationResponseDto[];

  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  total: number;

  @ApiProperty()
  totalPages: number;
}

export class SkillGapSourceDto {
  @ApiProperty({ format: 'uuid' })
  resourceRequestId: string;

  @ApiProperty()
  resourceRequestTitle: string;

  @ApiProperty()
  projectName: string;

  @ApiProperty()
  mandatory: boolean;

  @ApiProperty({ minimum: 1, maximum: 5 })
  minimumProficiency: number;

  @ApiPropertyOptional({ nullable: true })
  requiredDomain?: string | null;
}

export class SkillGapResponseDto {
  @ApiProperty({ format: 'uuid' })
  employeeId: string;

  @ApiProperty({ format: 'uuid' })
  skillId: string;

  @ApiProperty()
  skillName: string;

  @ApiProperty()
  skillCategory: string;

  @ApiProperty({ minimum: 0, maximum: 5 })
  currentProficiency: number;

  @ApiProperty({ minimum: 1, maximum: 5 })
  targetProficiency: number;

  @ApiProperty()
  proficiencyGap: number;

  @ApiProperty({ enum: SkillGapSeverity, enumName: 'SkillGapSeverity' })
  severity: SkillGapSeverity;

  @ApiProperty({ minimum: 1, maximum: 5 })
  suggestedPriority: number;

  @ApiProperty()
  explanation: string;

  @ApiProperty()
  careerInterestAligned: boolean;

  @ApiProperty()
  domainExperienceRelevant: boolean;

  @ApiProperty({ type: [SkillGapSourceDto] })
  sources: SkillGapSourceDto[];
}

export class SkillGapAnalysisResponseDto {
  @ApiProperty({ format: 'uuid' })
  employeeId: string;

  @ApiProperty()
  employeeName: string;

  @ApiProperty({ type: [SkillGapResponseDto] })
  gaps: SkillGapResponseDto[];

  @ApiProperty()
  summary: {
    high: number;
    medium: number;
    low: number;
    total: number;
  };
}
