import {
  IsDate,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { PROJECT_STATUSES, ProjectStatus } from './create-project.dto';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateProjectDto {
  @ApiPropertyOptional({ maxLength: 200 })
  @IsString()
  @IsOptional()
  @MaxLength(200)
  name?: string;

  @ApiPropertyOptional({ maxLength: 50, nullable: true })
  @IsString()
  @IsOptional()
  @MaxLength(50)
  code?: string | null;

  @ApiPropertyOptional({ maxLength: 200, nullable: true })
  @IsString()
  @IsOptional()
  @MaxLength(200)
  customer?: string | null;

  @ApiPropertyOptional({ maxLength: 2000, nullable: true })
  @IsString()
  @IsOptional()
  @MaxLength(2000)
  description?: string | null;

  @ApiPropertyOptional({ type: String, format: 'date', nullable: true })
  @Type(() => Date)
  @IsDate()
  @IsOptional()
  startDate?: Date | null;

  @ApiPropertyOptional({ type: String, format: 'date', nullable: true })
  @Type(() => Date)
  @IsDate()
  @IsOptional()
  endDate?: Date | null;

  @ApiPropertyOptional({ enum: PROJECT_STATUSES })
  @IsIn([...PROJECT_STATUSES])
  @IsOptional()
  status?: ProjectStatus;
}
