import { ApiProperty } from '@nestjs/swagger';

/** Skill record as returned by the skills endpoints. */
export class SkillResponseDto {
  @ApiProperty({ format: 'uuid', example: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d' })
  id: string;

  @ApiProperty({ example: 'TypeScript' })
  name: string;

  @ApiProperty({ nullable: true, example: 'Strongly typed JavaScript superset' })
  description: string | null;

  @ApiProperty({ example: 'Engineering', description: 'Defaults to "Technical" when omitted on create' })
  category: string;

  @ApiProperty({ example: '1-5', description: 'Proficiency level scale label; defaults to "1-5" when omitted on create' })
  levelScale: string;

  @ApiProperty({ example: 12, description: 'Number of employees holding this skill' })
  employeeCount: number;
}

/** Paginated-ish list response for GET /skills. */
export class SkillListResponseDto {
  @ApiProperty({ type: [SkillResponseDto] })
  data: SkillResponseDto[];

  @ApiProperty({ example: 42, description: 'Total number of skills matching the filter' })
  total: number;
}
