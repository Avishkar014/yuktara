import {
  IsDate,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { PROJECT_STATUSES, ProjectStatus } from './create-project.dto';

export class UpdateProjectDto {
  @IsString()
  @IsOptional()
  @MaxLength(200)
  name?: string;

  @IsString()
  @IsOptional()
  @MaxLength(50)
  code?: string | null;

  @IsString()
  @IsOptional()
  @MaxLength(200)
  customer?: string | null;

  @IsString()
  @IsOptional()
  @MaxLength(2000)
  description?: string | null;

  @Type(() => Date)
  @IsDate()
  @IsOptional()
  startDate?: Date | null;

  @Type(() => Date)
  @IsDate()
  @IsOptional()
  endDate?: Date | null;

  @IsIn([...PROJECT_STATUSES])
  @IsOptional()
  status?: ProjectStatus;
}
