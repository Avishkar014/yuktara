import { IsString, IsInt, IsOptional, Min, Max } from 'class-validator';


export class AddPreferredSkillDto {
  @IsString()
  @IsOptional()
  skillId: string;

  @IsInt()
  @Min(1)
  @Max(5)
  minimumProficiency?: number;
}