import {
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateSkillDto {
  @ApiProperty({ minLength: 2, maxLength: 120, example: 'TypeScript' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name: string;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiPropertyOptional({ minLength: 2, maxLength: 80, example: 'Engineering' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  category?: string;

  @ApiPropertyOptional({ minLength: 1, maxLength: 40, example: '1-5', description: 'Proficiency level scale label' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  levelScale?: string;
}
