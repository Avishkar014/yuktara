import {
  IsDate,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export const PROJECT_STATUSES = [
  'ACTIVE',
  'PLANNING',
  'ON_HOLD',
  'COMPLETED',
  'CANCELLED',
] as const;

export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export class CreateProjectDto {
  @ApiProperty({ maxLength: 200, example: 'Apollo Portal' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name: string;

  @ApiPropertyOptional({ maxLength: 50, example: 'APL-01' })
  @IsString()
  @IsOptional()
  @MaxLength(50)
  code?: string;

  @ApiPropertyOptional({ maxLength: 200, example: 'Acme Corp' })
  @IsString()
  @IsOptional()
  @MaxLength(200)
  customer?: string;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsString()
  @IsOptional()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ type: String, format: 'date', example: '2026-12-08' })
  @Type(() => Date)
  @IsDate()
  @IsOptional()
  startDate?: Date;

  @ApiPropertyOptional({ type: String, format: 'date', example: '2027-06-30' })
  @Type(() => Date)
  @IsDate()
  @IsOptional()
  endDate?: Date;

  @ApiPropertyOptional({ enum: PROJECT_STATUSES, default: 'ACTIVE' })
  @IsIn([...PROJECT_STATUSES])
  @IsOptional()
  status?: ProjectStatus = 'ACTIVE';
}
