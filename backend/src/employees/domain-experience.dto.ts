import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const numericValue = ({ value }: { value: unknown }) => {
  if (value === null || value === undefined || value === '') return value;
  return Number(value);
};

export class CreateDomainExperienceDto {
  @ApiProperty({ example: 'Banking and financial services' })
  @IsString()
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(100)
  domain: string;

  @ApiProperty({ minimum: 0, maximum: 80, example: 6 })
  @Type(() => Number)
  @Transform(numericValue)
  @IsInt()
  @Min(0)
  @Max(80)
  yearsOfExperience: number;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsString()
  @IsOptional()
  @MaxLength(200)
  evidenceProjectReference?: string;
}

export class UpdateDomainExperienceDto {
  @ApiPropertyOptional({ example: 'Banking and financial services' })
  @IsString()
  @IsOptional()
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @MinLength(2)
  @MaxLength(100)
  domain?: string;

  @ApiPropertyOptional({ minimum: 0, maximum: 80 })
  @Type(() => Number)
  @Transform(numericValue)
  @IsInt()
  @IsOptional()
  @Min(0)
  @Max(80)
  yearsOfExperience?: number;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsString()
  @IsOptional()
  @MaxLength(200)
  evidenceProjectReference?: string;
}
