import { IsString, IsOptional, IsEmail, IsEnum, IsDate, Min, Max, IsNumber } from 'class-validator';
import { WorkMode, Shift } from '@prisma/client';
import { Type } from 'class-transformer';

export class UpdateEmployeeDto {
  @IsString()
  @IsOptional()
  firstName?: string;

  @IsString()
  @IsOptional()
  lastName?: string;

  @IsString()
  @IsOptional()
  @IsEmail()
  email?: string;

  @IsString()
  @IsOptional()
  phone?: string;

  @IsString()
  @IsOptional()
  title?: string;

  @IsEnum(WorkMode)
  @IsOptional()
  workMode?: WorkMode;

  @IsEnum(Shift)
  @IsOptional()
  shift?: Shift;

  @IsString()
  @IsOptional()
  location?: string;

  @IsNumber()
  @Min(0)
  @Max(100)
  @IsOptional()
  availabilityPercentage?: number;

  @Type(() => Date)
  @IsDate()
  @IsOptional()
  hireDate?: Date;

  @IsString()
  @IsOptional()
  currentAllocationId?: string;

  @IsString()
  @IsOptional()
  employeeNumber?: string;

  @IsString()
  @IsOptional()
  careerInterests?: string;
}
