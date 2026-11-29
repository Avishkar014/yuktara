import { IsString, IsOptional, IsInt, IsPositive, Min, Max, IsNotEmpty, IsBoolean } from 'class-validator';

export class AddSkillDto {
  @IsString()
  @IsNotEmpty()
  skillId: string;

  @IsInt()
  @Min(1)
  @Max(5)
  @IsPositive()
  proficiencyLevel: number;

  @IsPositive()
  @IsOptional()
  yearsOfExperience?: number = 0;

  @IsBoolean()
  @IsOptional()
  primarySkill?: boolean = false;

  @IsString()
  @IsOptional()
  notes?: string;
}