import { ApiProperty } from '@nestjs/swagger';
import { Shift, WorkMode } from '@prisma/client';

/** Employee summary embedded in a shortlist entry. */
export class ShortlistEmployeeDto {
  @ApiProperty({ format: 'uuid', example: '6c7e6e2e-0b6a-4e1a-9a1c-7f5c9b7f6d21' })
  id: string;

  @ApiProperty({ example: 'E1001' })
  employeeNumber: string;

  @ApiProperty({ example: 'Asha' })
  firstName: string;

  @ApiProperty({ example: 'Rao' })
  lastName: string;

  @ApiProperty({ nullable: true, example: 'Senior Engineer' })
  title: string | null;

  @ApiProperty({ enum: WorkMode, enumName: 'WorkMode' })
  workMode: WorkMode;

  @ApiProperty({ enum: Shift, enumName: 'Shift', nullable: true })
  shift: Shift | null;

  @ApiProperty({ nullable: true, example: 'Bengaluru' })
  location: string | null;

  @ApiProperty({ example: 100 })
  availabilityPercentage: number;
}

/** User who created or last updated a shortlist entry. */
export class ShortlistActorDto {
  @ApiProperty({ format: 'uuid', example: 'a3bb189e-8bf9-3888-9912-ace4e6543002' })
  id: string;

  @ApiProperty({ example: 'Resource Manager' })
  displayName: string;

  @ApiProperty({ format: 'email', example: 'resource.manager@example.com' })
  email: string;
}

/** Persisted shortlist entry. */
export class ShortlistEntryResponseDto {
  @ApiProperty({ format: 'uuid', example: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d' })
  id: string;

  @ApiProperty({ format: 'uuid', example: 'b1f4d1a2-6f1a-4b1f-9b6c-2d9f0a4d5e6f' })
  resourceRequestId: string;

  @ApiProperty({ format: 'uuid', example: '6c7e6e2e-0b6a-4e1a-9a1c-7f5c9b7f6d21' })
  employeeId: string;

  @ApiProperty({ format: 'uuid', example: 'a3bb189e-8bf9-3888-9912-ace4e6543002' })
  shortlistedById: string;

  @ApiProperty({ nullable: true, example: 'Strong match for the required cloud skills' })
  notes: string | null;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-05T10:15:30.000Z' })
  createdAt: string;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-05T10:15:30.000Z' })
  updatedAt: string;

  @ApiProperty({ type: ShortlistEmployeeDto })
  employee: ShortlistEmployeeDto;

  @ApiProperty({ type: ShortlistActorDto })
  shortlistedBy: ShortlistActorDto;
}

/** Result of removing a shortlisted candidate. */
export class ShortlistRemovalResponseDto {
  @ApiProperty({ example: true })
  success: boolean;
}
