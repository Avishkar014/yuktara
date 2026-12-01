import { Transform, Type } from 'class-transformer';
import {
  IsString,
  IsOptional,
  IsInt,
  Min,
  Max,
  IsNotEmpty,
  IsBoolean,
  IsPositive,
} from 'class-validator';

const numericValue = ({ value }: { value: unknown }) => {
  if (value === null || value === undefined || value === '') {
    return value;
  }
  return Number(value);
};

const booleanValue = ({ value }: { value: unknown }) => {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
};

export class AddSkillDto {
  @IsString()
  @IsNotEmpty()
  skillId: string;

  @Type(() => Number)
  @Transform(numericValue)
  @IsInt()
  @Min(1)
  @Max(5)
  @IsPositive()
  proficiencyLevel: number;

  @Type(() => Number)
  @Transform(numericValue)
  @IsInt()
  @Min(0)
  @IsOptional()
  yearsOfExperience?: number = 0;

  @Transform(booleanValue)
  @IsBoolean()
  @IsOptional()
  primarySkill?: boolean = false;

  @IsString()
  @IsOptional()
  notes?: string;
}
