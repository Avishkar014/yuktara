import { IsString, IsOptional, IsEmail, IsEnum, IsDate, Min, Max, IsPositive, IsNotEmpty } from 'class-validator';
import { WorkMode, Shift } from '@prisma/client';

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

  @IsPositive()
  @IsOptional()
  availabilityPercentage?: number;

  @IsDate()
  @IsOptional()
  hireDate?: Date;

  @IsString()
  @IsOptional()
  currentAllocationId?: string;

  @IsString()
  @IsOptional()
  employeeNumber?: string;
}