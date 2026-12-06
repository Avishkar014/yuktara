import { Type } from 'class-transformer';
import {
  IsDate,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { InterviewStatus } from '@prisma/client';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateResourceRequestInterviewDto {
  @ApiProperty({ enum: InterviewStatus, enumName: 'InterviewStatus' })
  @IsEnum(InterviewStatus)
  status: InterviewStatus;

  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    description: 'Required when status is SCHEDULED and forbidden otherwise.',
  })
  @Type(() => Date)
  @IsDate()
  @IsOptional()
  scheduledAt?: Date;

  @ApiPropertyOptional({
    maxLength: 1000,
    description: 'Interview result or context; required for PASSED or FAILED.',
  })
  @IsString()
  @MaxLength(1000)
  @IsOptional()
  outcome?: string;
}
