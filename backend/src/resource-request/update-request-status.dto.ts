import { IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { RequestStatus } from '@prisma/client';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateRequestStatusDto {
  @ApiProperty({ enum: RequestStatus, enumName: 'RequestStatus', description: 'Target status (approval workflow)' })
  @IsEnum(RequestStatus)
  @IsNotEmpty()
  status: RequestStatus;

  @ApiPropertyOptional({ maxLength: 1000, description: 'Comment recorded with the transition' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comment?: string;

  @ApiPropertyOptional({ minLength: 10, maxLength: 1000, description: 'Required when rejecting (min 10 chars)' })
  @IsOptional()
  @IsString()
  @MinLength(10, { message: 'rejectionReason must be at least 10 characters long' })
  @MaxLength(1000)
  rejectionReason?: string;
}
