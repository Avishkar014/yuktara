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

export class RetentionPolicyDto {
  // null = indefinite retention (no automated deletion exists in any case).
  @ValidateIf((_object, value) => value !== null)
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(36500)
  retentionDays?: number | null;

  @IsString()
  @MinLength(10)
  @MaxLength(1000)
  reason: string;
}
