import { IsInt, IsOptional, IsBoolean } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateRequestSkillDto {
  @ApiPropertyOptional({ description: 'Minimum proficiency level (1-5)' })
  @IsInt()
  @IsOptional()
  minimumProficiency?: number;

  @ApiPropertyOptional({ description: 'Toggle mandatory/preferred' })
  @IsBoolean()
  @IsOptional()
  mandatory?: boolean;

  @ApiPropertyOptional({ description: 'Display order of the requirement' })
  @IsInt()
  @IsOptional()
  orderIndex?: number;
}
