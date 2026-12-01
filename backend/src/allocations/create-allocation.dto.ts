import { IsString, IsOptional, IsEnum, IsDate, Min, Max, IsPositive, IsNotEmpty } from 'class-validator';
import { WorkMode, Shift } from '@prisma/client';
import { Type } from 'class-transformer';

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

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  startDate?: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  endDate?: Date;

  @IsPositive()
  @Min(1)
  @Max(100)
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
