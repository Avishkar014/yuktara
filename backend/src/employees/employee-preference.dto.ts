import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { WorkMode } from '@prisma/client';

const normalizeList = ({ value }: { value: unknown }) =>
  Array.isArray(value)
    ? value.map((item) => typeof item === 'string' ? item.trim() : item)
    : value;

export class UpdateEmployeePreferenceDto {
  @IsOptional()
  @Transform(normalizeList)
  @IsArray()
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(100, { each: true })
  preferredLocations?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(3)
  @ArrayUnique()
  @IsEnum(WorkMode, { each: true })
  preferredWorkModes?: WorkMode[];

  @IsOptional()
  @Transform(normalizeList)
  @IsArray()
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(100, { each: true })
  preferredDomains?: string[];

  @IsOptional()
  @Transform(normalizeList)
  @IsArray()
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(100, { each: true })
  preferredRoles?: string[];
}
