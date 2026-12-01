import { IsString, IsOptional, IsEnum, IsNotEmpty, MaxLength } from 'class-validator';
import { AllocationStatus } from './allocation.enum';

export class StatusUpdateDto {
  @IsString()
  @IsNotEmpty()
  @IsEnum(AllocationStatus)
  status: AllocationStatus;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}
