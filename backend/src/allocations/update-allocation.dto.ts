import { IsString, IsOptional, IsEnum, IsDate, Min, Max, IsPositive, IsNotEmpty } from 'class-validator';
import { WorkMode, Shift } from '@prisma/client';

export class UpdateAllocationDto {
  @IsOptional()
  @IsDate()
  startDate?: Date;

  @IsOptional()
  @IsDate()
  endDate?: Date;

  @IsOptional()
  @IsPositive()
  @Max(100)
  allocationPercentage?: number;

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