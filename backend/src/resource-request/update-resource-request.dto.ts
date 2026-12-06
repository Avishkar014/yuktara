import { IsString, IsOptional, IsInt, IsPositive, IsEnum, IsDate, Min, Max, IsNotEmpty, IsArray, ArrayMaxSize, ArrayUnique, MinLength, MaxLength, IsBoolean } from 'class-validator';
import { Transform } from 'class-transformer';
import { WorkMode, Shift } from '@prisma/client';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateResourceRequestDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  title?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({ minimum: 1 })
  @IsInt()
  @IsOptional()
  headcount?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsPositive()
  @IsOptional()
  allocationPercentage?: number;

  @ApiPropertyOptional({ type: String, format: 'date-time' })
  @IsDate()
  @IsOptional()
  dateRangeStart?: Date;

  @ApiPropertyOptional({ type: String, format: 'date-time' })
  @IsDate()
  @IsOptional()
  dateRangeEnd?: Date;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  experienceRange?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  mandatoryCertificationName?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @MinLength(2)
  @MaxLength(100)
  requiredDomain?: string;

  @ApiPropertyOptional({ type: [String], maxItems: 10 })
  @IsArray()
  @IsOptional()
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(100, { each: true })
  preferredDomains?: string[];

  @ApiPropertyOptional({ enum: WorkMode })
  @IsEnum(WorkMode)
  @IsOptional()
  workMode?: WorkMode;

  @ApiPropertyOptional({ enum: Shift })
  @IsEnum(Shift)
  @IsOptional()
  shift?: Shift;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  location?: string;

  @ApiPropertyOptional({ minimum: 1 })
  @IsInt()
  @IsOptional()
  priority?: number;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  billingStatus?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  businessJustification?: string;

  @ApiPropertyOptional({ type: String, format: 'date-time', description: 'Expected fulfillment date' })
  @IsDate()
  @IsOptional()
  expectedFulfillmentDate?: Date;

  @ApiPropertyOptional({
    description: 'Enable or disable the customer interview requirement.',
  })
  @IsBoolean()
  @IsOptional()
  interviewRequired?: boolean;
}
