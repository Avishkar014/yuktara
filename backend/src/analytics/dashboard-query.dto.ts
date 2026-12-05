import { IsDateString, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class DashboardQueryDto {
  @ApiPropertyOptional({ type: String, format: 'date', example: '2026-01-01', description: 'Start of the reporting window (inclusive)' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ type: String, format: 'date', example: '2026-12-31', description: 'End of the reporting window (inclusive)' })
  @IsOptional()
  @IsDateString()
  to?: string;
}
