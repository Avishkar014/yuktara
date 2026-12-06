import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  Matches,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import {
  LearningRecommendationStatus,
  SkillGapSeverity,
} from '@prisma/client';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const numericValue = ({ value }: { value: unknown }) => {
  if (value === null || value === undefined || value === '') return value;
  return Number(value);
};

export class CreateLearningRecommendationDto {
  @ApiProperty({ format: 'uuid' })
  @IsString()
  @Transform(trim)
  employeeId: string;

  @ApiProperty({ format: 'uuid' })
  @IsString()
  @Transform(trim)
  skillId: string;

  @ApiProperty({ minimum: 0, maximum: 5 })
  @Type(() => Number)
  @Transform(numericValue)
  @IsInt()
  @Min(0)
  @Max(5)
  currentProficiency: number;

  @ApiProperty({ minimum: 1, maximum: 5 })
  @Type(() => Number)
  @Transform(numericValue)
  @IsInt()
  @Min(1)
  @Max(5)
  targetProficiency: number;

  @ApiProperty({ minLength: 3, maxLength: 300 })
  @IsString()
  @Transform(trim)
  @MinLength(3)
  @MaxLength(300)
  recommendedActivity: string;

  @ApiProperty({ minLength: 2, maxLength: 150 })
  @IsString()
  @Transform(trim)
  @MinLength(2)
  @MaxLength(150)
  provider: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @Transform(trim)
  @Matches(/^https?:\/\//i, {
    message: 'resourceUrl must start with http:// or https://',
  })
  @MaxLength(500)
  resourceUrl?: string;

  @ApiProperty({ minimum: 1, maximum: 1000 })
  @Type(() => Number)
  @Transform(numericValue)
  @IsInt()
  @Min(1)
  @Max(1000)
  estimatedHours: number;

  @ApiProperty({ minimum: 1, maximum: 5, default: 3 })
  @Type(() => Number)
  @Transform(numericValue)
  @IsInt()
  @Min(1)
  @Max(5)
  priority: number = 3;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsDateString()
  targetCompletionDate?: string;

  @ApiProperty({ enum: SkillGapSeverity, enumName: 'SkillGapSeverity' })
  @IsEnum(SkillGapSeverity)
  gapSeverity: SkillGapSeverity;

  @ApiProperty({ minLength: 10, maxLength: 2000 })
  @IsString()
  @Transform(trim)
  @MinLength(10)
  @MaxLength(2000)
  gapExplanation: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsString()
  @Transform(trim)
  sourceResourceRequestId?: string;
}

export class UpdateLearningRecommendationStatusDto {
  @ApiProperty({
    enum: LearningRecommendationStatus,
    enumName: 'LearningRecommendationStatus',
  })
  @IsEnum(LearningRecommendationStatus)
  status: LearningRecommendationStatus;

  @ApiPropertyOptional({ minimum: 0, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @Transform(numericValue)
  @IsInt()
  @Min(0)
  @Max(100)
  progressPercentage?: number;
}

export class LearningRecommendationListQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsString()
  @Transform(trim)
  employeeId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsString()
  @Transform(trim)
  skillId?: string;

  @ApiPropertyOptional({
    enum: LearningRecommendationStatus,
    enumName: 'LearningRecommendationStatus',
  })
  @IsOptional()
  @IsEnum(LearningRecommendationStatus)
  status?: LearningRecommendationStatus;

  @ApiPropertyOptional({
    enum: SkillGapSeverity,
    enumName: 'SkillGapSeverity',
  })
  @IsOptional()
  @IsEnum(SkillGapSeverity)
  severity?: SkillGapSeverity;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsString()
  @Transform(trim)
  resourceRequestId?: string;

  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @Transform(numericValue)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @Transform(numericValue)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;
}

export class SkillGapQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsString()
  @Transform(trim)
  resourceRequestId?: string;
}
