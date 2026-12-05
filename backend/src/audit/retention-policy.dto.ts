import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RetentionPolicyDto {
  // null = indefinite retention (no automated deletion exists in any case).
  @ApiPropertyOptional({
    nullable: true,
    minimum: 1,
    maximum: 36500,
    description: 'Retention in days; null means indefinite retention',
  })
  @ValidateIf((_object, value) => value !== null)
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(36500)
  retentionDays?: number | null;

  @ApiProperty({ minLength: 10, maxLength: 1000, description: 'Reason recorded with the policy change' })
  @IsString()
  @MinLength(10)
  @MaxLength(1000)
  reason: string;
}
