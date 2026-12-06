import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const numericValue = ({ value }: { value: unknown }) => {
  if (value === null || value === undefined || value === '') return value;
  return Number(value);
};

export class CreateCertificationReimbursementDto {
  @ApiProperty({ example: 'AWS Certified Solutions Architect' })
  @IsString()
  @Transform(trim)
  @MinLength(2)
  @MaxLength(150)
  certificationName: string;

  @ApiProperty({ example: 'Amazon Web Services' })
  @IsString()
  @Transform(trim)
  @MinLength(2)
  @MaxLength(150)
  certificationProvider: string;

  @ApiProperty({ example: '2026-06-15' })
  @IsDateString()
  certificationDate: string;

  @ApiProperty({ minimum: 0.01, maximum: 10000000, example: 1250.5 })
  @Type(() => Number)
  @Transform(numericValue)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(10000000)
  requestedAmount: number;

  @ApiPropertyOptional({ minLength: 3, maxLength: 3, default: 'INR', example: 'INR' })
  @IsOptional()
  @IsString()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @Matches(/^[A-Z]{3}$/, {
    message: 'currency must be a three-letter ISO currency code',
  })
  currency?: string;

  @ApiProperty({ minLength: 10, maxLength: 2000 })
  @IsString()
  @Transform(trim)
  @MinLength(10)
  @MaxLength(2000)
  justification: string;
}

export class UpdateCertificationReimbursementDto {
  @ApiPropertyOptional({ example: 'AWS Certified Solutions Architect' })
  @IsOptional()
  @IsString()
  @Transform(trim)
  @MinLength(2)
  @MaxLength(150)
  certificationName?: string;

  @ApiPropertyOptional({ example: 'Amazon Web Services' })
  @IsOptional()
  @IsString()
  @Transform(trim)
  @MinLength(2)
  @MaxLength(150)
  certificationProvider?: string;

  @ApiPropertyOptional({ example: '2026-06-15' })
  @IsOptional()
  @IsDateString()
  certificationDate?: string;

  @ApiPropertyOptional({ minimum: 0.01, maximum: 10000000 })
  @IsOptional()
  @Type(() => Number)
  @Transform(numericValue)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(10000000)
  requestedAmount?: number;

  @ApiPropertyOptional({ minLength: 3, maxLength: 3, example: 'INR' })
  @IsOptional()
  @IsString()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @Matches(/^[A-Z]{3}$/, {
    message: 'currency must be a three-letter ISO currency code',
  })
  currency?: string;

  @ApiPropertyOptional({ minLength: 10, maxLength: 2000 })
  @IsOptional()
  @IsString()
  @Transform(trim)
  @MinLength(10)
  @MaxLength(2000)
  justification?: string;
}
