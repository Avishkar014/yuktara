import { IsString, IsOptional, IsInt, IsPositive, IsEnum, IsDate, Min, Max, IsNotEmpty } from 'class-validator';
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
}
