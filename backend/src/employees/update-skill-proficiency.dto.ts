import { IsInt, Min, Max, IsPositive, IsNotEmpty, IsOptional } from 'class-validator';

export class UpdateSkillProficiencyDto {
  @IsInt()
  @Min(1)
  @Max(5)
  @IsPositive()
  proficiencyLevel: number;

  @IsPositive()
  @IsOptional()
  yearsOfExperience?: number;
}