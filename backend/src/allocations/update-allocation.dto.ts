import { IsString, IsOptional, IsEnum, IsDate, Min, Max, IsPositive, IsNotEmpty } from 'class-validator';
import { WorkMode, Shift } from '@prisma/client';
import { Type } from 'class-transformer';

export class UpdateAllocationDto {
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  startDate?: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  endDate?: Date;

  @IsOptional()
  @IsPositive()
  @Max(100)
  allocationPercentage?: number;

  @IsOptional()
  @IsString()
  reason?: string;

  @IsOptional()
  @IsEnum(WorkMode)
  workMode?: WorkMode;

  @IsOptional()
  @IsEnum(Shift)
  shift?: Shift;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}
