import { IsString, IsOptional, IsInt, IsPositive, IsEnum, IsDate, Min, Max, IsNotEmpty } from 'class-validator';
import { RequestStatus, WorkMode, Shift } from '@prisma/client';

export class UpdateResourceRequestDto {
  @IsString()
  @IsOptional()
  title?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsInt()
  @IsOptional()
  headcount?: number;

  @IsPositive()
  @IsOptional()
  allocationPercentage?: number;

  @IsDate()
  @IsOptional()
  dateRangeStart?: Date;

  @IsDate()
  @IsOptional()
  dateRangeEnd?: Date;

  @IsString()
  @IsOptional()
  experienceRange?: string;

  @IsEnum(WorkMode)
  @IsOptional()
  workMode?: WorkMode;

  @IsEnum(Shift)
  @IsOptional()
  shift?: Shift;

  @IsString()
  @IsOptional()
  location?: string;

  @IsEnum(RequestStatus)
  @IsOptional()
  status?: RequestStatus;

  @IsInt()
  @IsOptional()
  priority?: number;

  @IsString()
  @IsOptional()
  billingStatus?: string;

  @IsString()
  @IsOptional()
  businessJustification?: string;

  @IsDate()
  @IsOptional()
  expectedFulfillmentDate?: Date;
}