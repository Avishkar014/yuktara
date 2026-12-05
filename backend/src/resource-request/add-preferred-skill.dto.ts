import { IsString, IsInt, IsOptional, Min, Max } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';


export class AddPreferredSkillDto {
  @ApiProperty({ description: 'Skill UUID' })
  @IsString()
  @IsOptional()
  skillId: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  minimumProficiency?: number;
}
