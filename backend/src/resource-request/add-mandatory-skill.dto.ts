import { IsString, IsInt, IsNotEmpty, IsBoolean, Min, Max } from 'class-validator';


export class AddMandatorySkillDto {
  @IsString()
  @IsNotEmpty()
  skillId: string;

  @IsBoolean()
  @IsNotEmpty()
  mandatory: boolean;

  @IsInt()
  @Min(1)
  @Max(5)
  minimumProficiency: number;
}