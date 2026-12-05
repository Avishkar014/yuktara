import { IsString, IsInt, IsNotEmpty, IsBoolean, Min, Max } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';


export class AddMandatorySkillDto {
  @ApiProperty({ description: 'Skill UUID' })
  @IsString()
  @IsNotEmpty()
  skillId: string;

  @ApiProperty({ example: true, description: 'Whether the skill is mandatory' })
  @IsBoolean()
  @IsNotEmpty()
  mandatory: boolean;

  @ApiProperty({ minimum: 1, maximum: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  minimumProficiency: number;
}
