import { IsInt, IsOptional, IsBoolean } from 'class-validator';

export class UpdateRequestSkillDto {
  @IsInt()
  @IsOptional()
  minimumProficiency?: number;

  @IsBoolean()
  @IsOptional()
  mandatory?: boolean;

  @IsInt()
  @IsOptional()
  orderIndex?: number;
}