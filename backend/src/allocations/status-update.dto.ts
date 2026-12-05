import { IsString, IsOptional, IsEnum, IsNotEmpty, MaxLength } from 'class-validator';
import { AllocationStatus } from './allocation.enum';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class StatusUpdateDto {
  @ApiProperty({ enum: AllocationStatus, description: 'Target allocation status' })
  @IsString()
  @IsNotEmpty()
  @IsEnum(AllocationStatus)
  status: AllocationStatus;

  @ApiPropertyOptional({ maxLength: 1000, description: 'Reason for the transition' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}
