import { ApiProperty } from '@nestjs/swagger';
import { PROJECT_STATUSES } from './create-project.dto';

/** Project record as returned by the projects endpoints. */
export class ProjectResponseDto {
  @ApiProperty({ format: 'uuid', example: '3fa85f64-5717-4562-b3fc-2c963f66afa6' })
  id: string;

  @ApiProperty({ example: 'Apollo Portal' })
  name: string;

  @ApiProperty({ example: 'APL-01', description: 'Falls back to the project id when no code was set' })
  code: string;

  @ApiProperty({ example: 'Acme Corp', description: 'Falls back to "Internal" when no customer was set' })
  customer: string;

  @ApiProperty({ example: 'Customer-facing delivery portal', description: 'Falls back to a default sentence when no description was set' })
  description: string;

  @ApiProperty({ type: String, format: 'date', nullable: true, example: '2026-12-08' })
  startDate: Date | null;

  @ApiProperty({ type: String, format: 'date', nullable: true, example: '2027-06-30' })
  endDate: Date | null;

  @ApiProperty({ enum: PROJECT_STATUSES, example: 'ACTIVE' })
  status: string;

  @ApiProperty({ example: 3, description: 'Number of resource requests linked to the project' })
  resourceRequestCount: number;
}

/** List response for GET /projects. */
export class ProjectListResponseDto {
  @ApiProperty({ type: [ProjectResponseDto] })
  data: ProjectResponseDto[];

  @ApiProperty({ example: 8, description: 'Total number of projects matching the filter' })
  total: number;
}
