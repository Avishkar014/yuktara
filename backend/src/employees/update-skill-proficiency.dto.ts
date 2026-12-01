import { IsInt, Min, Max, IsOptional, IsPositive } from 'class-validator';

export class UpdateSkillProficiencyDto {
  @IsInt()
  @Min(1)
  @Max(5)
  @IsPositive()
  proficiencyLevel: number;

  @IsInt()
  @Min(0)
  @IsOptional()
  yearsOfExperience?: number;
}
