import { IsString, IsOptional, IsEnum, IsDate, IsEmail, Min, Max, IsNumber, IsNotEmpty } from 'class-validator';
import { WorkMode, Shift } from '@prisma/client';
import { Type } from 'class-transformer';

export class CreateEmployeeDto {
  @IsString()
  @IsNotEmpty()
  employeeNumber: string;

  @IsString()
  @IsNotEmpty()
  firstName: string;

  @IsString()
  @IsNotEmpty()
  lastName: string;

  @IsString()
  @IsNotEmpty()
  @IsEmail()
  email: string;

  @IsString()
  @IsOptional()
  phone?: string;

  @IsString()
  @IsOptional()
  title?: string;

  @IsEnum(WorkMode)
  @IsOptional()
  workMode: WorkMode = WorkMode.ON_SITE;

  @IsEnum(Shift)
  @IsOptional()
  shift: Shift = Shift.MORNING;

  @IsString()
  @IsOptional()
  location?: string;

  @IsNumber()
  @Min(0)
  @Max(100)
  @IsOptional()
  availabilityPercentage?: number = 100;

  @Type(() => Date)
  @IsDate()
  hireDate: Date;

  @IsString()
  @IsOptional()
  currentAllocationId?: string;

  @IsString()
  @IsOptional()
  careerInterests?: string;
}
