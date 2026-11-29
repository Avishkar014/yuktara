import { IsString, IsOptional, IsEnum, IsDate, Min, Max, IsPositive, IsNotEmpty, IsBoolean } from 'class-validator';
import { WorkMode, Shift } from '@prisma/client';

export class CreateAllocationDto {
  @IsString()
  @IsNotEmpty()
  employeeId: string;

  @IsString()
  @IsNotEmpty()
  projectId: string;

  @IsOptional()
  @IsString()
  resourceRequestId?: string;

  @IsDate()
  @IsOptional()
  startDate?: Date;

  @IsDate()
  @IsOptional()
  endDate?: Date;

  @IsPositive()
  @IsOptional()
  allocationPercentage?: number = 100;

  @IsEnum(WorkMode)
  @IsOptional()
  workMode: WorkMode = WorkMode.ON_SITE;

  @IsEnum(Shift)
  @IsOptional()
  shift: Shift = Shift.MORNING;

  @IsString()
  @IsOptional()
  location?: string;

  @IsString()
  @IsOptional()
  notes?: string;
}