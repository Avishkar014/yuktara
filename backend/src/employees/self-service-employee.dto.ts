import {
  IsString,
  IsOptional,
  IsEnum,
  Min,
  Max,
  IsInt,
} from 'class-validator';
import { WorkMode, Shift } from '@prisma/client';

/**
 * Self-service profile update. The global ValidationPipe runs with
 * whitelist + forbidNonWhitelisted, so any protected employment, identity or
 * administrative field sent by the client is rejected with a 400 before the
 * service runs. The service additionally rejects those keys explicitly.
 *
 * Deliberately excluded (admin-only / protected): employeeNumber, firstName,
 * lastName, email, title, hireDate, status, currentAllocationId.
 */
export class SelfServiceEmployeeDto {
  @IsString()
  @IsOptional()
  phone?: string;

  @IsEnum(WorkMode)
  @IsOptional()
  workMode?: WorkMode;

  @IsEnum(Shift)
  @IsOptional()
  shift?: Shift;

  @IsString()
  @IsOptional()
  location?: string;

  @IsInt()
  @Min(0)
  @Max(100)
  @IsOptional()
  availabilityPercentage?: number;

  @IsString()
  @IsOptional()
  careerInterests?: string;
}
