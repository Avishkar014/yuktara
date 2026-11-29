import { IsString, IsOptional, IsEnum, IsNotEmpty } from 'class-validator';
import { AllocationStatus } from './allocation.enum';

export class StatusUpdateDto {
  @IsString()
  @IsNotEmpty()
  @IsEnum(AllocationStatus)
  status: AllocationStatus;
}