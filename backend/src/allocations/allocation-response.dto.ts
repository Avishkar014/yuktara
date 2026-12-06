import { ApiProperty } from '@nestjs/swagger';
import {
  AllocationStatus,
  Shift,
  WorkMode,
} from '@prisma/client';

/** Employee summary embedded in allocation responses. */
export class AllocationEmployeeSummaryDto {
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
}

/** Project summary embedded in allocation responses. */
export class AllocationProjectSummaryDto {
  @ApiProperty({ format: 'uuid', example: '3fa85f64-5717-4562-b3fc-2c963f66afa6' })
  id: string;

  @ApiProperty({ example: 'Apollo Portal' })
  name: string;

  @ApiProperty({ nullable: true, example: 'Acme Corp' })
  customer: string | null;
}

/** Resource-request summary embedded in allocation responses. */
export class AllocationResourceRequestSummaryDto {
  @ApiProperty({ format: 'uuid', example: 'b1f4d1a2-6f1a-4b1f-9b6c-2d9f0a4d5e6f' })
  id: string;

  @ApiProperty({ example: 'Senior Backend Engineer' })
  title: string;

  @ApiProperty({ type: AllocationProjectSummaryDto })
  project: AllocationProjectSummaryDto;
}

/** Core allocation record. */
export class AllocationResponseDto {
  @ApiProperty({ format: 'uuid', example: 'c2a3b4c5-d6e7-4f8a-9b0c-1d2e3f4a5b6c' })
  id: string;

  @ApiProperty({ format: 'uuid', example: '6c7e6e2e-0b6a-4e1a-9a1c-7f5c9b7f6d21' })
  employeeId: string;

  @ApiProperty({ format: 'uuid', nullable: true, example: 'b1f4d1a2-6f1a-4b1f-9b6c-2d9f0a4d5e6f' })
  resourceRequestId: string | null;

  @ApiProperty({ example: 50, minimum: 1, maximum: 100 })
  allocationPercentage: number;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-10T00:00:00.000Z' })
  startDate: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true, example: '2027-01-10T00:00:00.000Z' })
  endDate: string | null;

  @ApiProperty({ nullable: true, example: 'Planned project allocation' })
  notes: string | null;

  @ApiProperty({ enum: AllocationStatus, enumName: 'AllocationStatus' })
  status: AllocationStatus;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-05T10:15:30.000Z' })
  createdAt: string;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-05T10:15:30.000Z' })
  updatedAt: string;
}

/** Allocation record returned by list endpoints. */
export class AllocationListItemResponseDto extends AllocationResponseDto {
  @ApiProperty({ type: AllocationEmployeeSummaryDto })
  employee: AllocationEmployeeSummaryDto;

  @ApiProperty({ type: AllocationResourceRequestSummaryDto, nullable: true })
  resourceRequest: AllocationResourceRequestSummaryDto | null;
}

/** Paginated allocation list. */
export class AllocationListResponseDto {
  @ApiProperty({ type: [AllocationListItemResponseDto] })
  data: AllocationListItemResponseDto[];

  @ApiProperty({ example: 1, minimum: 1 })
  page: number;

  @ApiProperty({ example: 10, minimum: 1, maximum: 100 })
  limit: number;

  @ApiProperty({ example: 32 })
  total: number;

  @ApiProperty({ example: 4 })
  totalPages: number;
}

/** Actor embedded in allocation-history entries. */
export class AllocationHistoryActorDto {
  @ApiProperty({ format: 'uuid', example: 'a3bb189e-8bf9-3888-9912-ace4e6543002' })
  id: string;

  @ApiProperty({ example: 'Resource Manager' })
  displayName: string;
}

/** Allocation status/history entry. */
export class AllocationHistoryResponseDto {
  @ApiProperty({ format: 'uuid', example: 'f5a6b7c8-d9e0-4f1a-8b2c-3d4e5f6a7b8c' })
  id: string;

  @ApiProperty({ format: 'uuid', example: 'c2a3b4c5-d6e7-4f8a-9b0c-1d2e3f4a5b6c' })
  allocationId: string;

  @ApiProperty({ format: 'uuid', example: '6c7e6e2e-0b6a-4e1a-9a1c-7f5c9b7f6d21' })
  employeeId: string;

  @ApiProperty({ format: 'uuid', nullable: true, example: 'b1f4d1a2-6f1a-4b1f-9b6c-2d9f0a4d5e6f' })
  resourceRequestId: string | null;

  @ApiProperty({ nullable: true, example: 40 })
  previousPercentage: number | null;

  @ApiProperty({ nullable: true, example: 50 })
  newPercentage: number | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  previousStartDate: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  newStartDate: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  previousEndDate: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  newEndDate: string | null;

  @ApiProperty({ enum: AllocationStatus, enumName: 'AllocationStatus', nullable: true })
  previousStatus: AllocationStatus | null;

  @ApiProperty({ enum: AllocationStatus, enumName: 'AllocationStatus' })
  newStatus: AllocationStatus;

  @ApiProperty({ nullable: true, example: 'Allocation confirmed' })
  reason: string | null;

  @ApiProperty({ format: 'uuid', example: 'a3bb189e-8bf9-3888-9912-ace4e6543002' })
  actorId: string;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: string;

  @ApiProperty({ type: AllocationHistoryActorDto })
  actor: AllocationHistoryActorDto;
}

/** Raw audit entry embedded in a detailed allocation. */
export class AllocationAuditLogDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'ALLOCATION' })
  entityType: string;

  @ApiProperty({ format: 'uuid' })
  entityId: string;

  @ApiProperty({ example: 'UPDATE' })
  action: string;

  @ApiProperty({ nullable: true, type: 'string' })
  beforeValue: string | null;

  @ApiProperty({ nullable: true, type: 'string' })
  afterValue: string | null;

  @ApiProperty({ format: 'uuid', nullable: true })
  actorId: string | null;

  @ApiProperty({ nullable: true })
  actorDisplayName: string | null;

  @ApiProperty({ nullable: true, example: '203.0.113.10' })
  ipAddress: string | null;

  @ApiProperty({ nullable: true })
  correlationId: string | null;

  @ApiProperty({ nullable: true })
  justification: string | null;

  @ApiProperty({ nullable: true, type: 'object', additionalProperties: true })
  metadata: Record<string, unknown> | null;

  @ApiProperty({ type: String, format: 'date-time' })
  timestamp: string;
}

/** Detailed allocation returned by GET /allocations/:id. */
export class AllocationDetailResponseDto extends AllocationListItemResponseDto {
  @ApiProperty({ type: [AllocationHistoryResponseDto] })
  history: AllocationHistoryResponseDto[];

  @ApiProperty({ type: [AllocationAuditLogDto] })
  auditLogs: AllocationAuditLogDto[];
}

/** Employee summary used by matching results. */
export class MatchCandidateEmployeeDto {
  @ApiProperty({ format: 'uuid' })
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

/** One weighted matching criterion. */
export class MatchCriterionDto {
  @ApiProperty({
    enum: [
      'mandatorySkill',
      'proficiency',
      'availability',
      'experience',
      'domain',
      'locationWorkMode',
      'certification',
      'preference',
    ],
  })
  key: string;

  @ApiProperty({ example: 'Mandatory skills' })
  label: string;

  @ApiProperty({ example: 30 })
  weight: number;

  @ApiProperty({ example: 30 })
  score: number;

  @ApiProperty({ example: true })
  eligible: boolean;

  @ApiProperty({ example: true })
  available: boolean;

  @ApiProperty({ example: 'All mandatory skills meet the requested proficiency.' })
  explanation: string;
}

/** Mandatory skill matched by a candidate. */
export class MatchedSkillDto {
  @ApiProperty({ format: 'uuid' })
  skillId: string;

  @ApiProperty({ example: 'TypeScript' })
  skillName: string;

  @ApiProperty({ example: 3 })
  requiredProficiency: number;

  @ApiProperty({ example: 4 })
  actualProficiency: number;

  @ApiProperty({ nullable: true, example: 6 })
  yearsOfExperience: number | null;
}

/** Mandatory skill missing from a candidate. */
export class MissingSkillDto {
  @ApiProperty({ format: 'uuid' })
  skillId: string;

  @ApiProperty({ example: 'TypeScript' })
  skillName: string;

  @ApiProperty({ example: 3 })
  requiredProficiency: number;
}

/** Ranked matching candidate. */
export class MatchingCandidateDto {
  @ApiProperty({ type: MatchCandidateEmployeeDto })
  employee: MatchCandidateEmployeeDto;

  @ApiProperty({ example: 92.5 })
  score: number;

  @ApiProperty({ example: true })
  eligible: boolean;

  @ApiProperty({ example: 50, minimum: 0, maximum: 100 })
  capacityAvailable: number;

  @ApiProperty({ type: [MatchCriterionDto] })
  criteria: MatchCriterionDto[];

  @ApiProperty({ type: [MatchedSkillDto] })
  matchedSkills: MatchedSkillDto[];

  @ApiProperty({ type: [MissingSkillDto] })
  missingSkills: MissingSkillDto[];
}

export class AutoAllocationCandidateDto extends MatchingCandidateDto {
  @ApiProperty({ example: 1 }) rank: number;

  @ApiProperty({ example: true }) recommended: boolean;

  @ApiProperty({ example: 100 }) allocationPercentage: number;
}

export class AutoAllocationRecommendationDto {
  @ApiProperty({ format: 'uuid' }) resourceRequestId: string;

  @ApiProperty({ example: 3 }) requestedHeadcount: number;

  @ApiProperty({ example: 2 }) remainingPositions: number;

  @ApiProperty({ example: 1 }) activeAllocationCount: number;

  @ApiProperty({ example: 4 }) eligibleCandidateCount: number;

  @ApiProperty({ example: 0 }) unfilledEligiblePositions: number;

  @ApiProperty({ example: 'Ranked eligible candidates.' }) message: string;

  @ApiProperty({ type: [AutoAllocationCandidateDto] })
  candidates: AutoAllocationCandidateDto[];
}

export class AutoAllocationResultDto {
  @ApiProperty({ format: 'uuid' }) decisionId: string;

  @ApiProperty({ format: 'uuid' }) resourceRequestId: string;

  @ApiProperty({ example: 2 }) createdAllocationCount: number;

  @ApiProperty({ example: 1 }) unfilledPositions: number;

  @ApiProperty({ type: [AllocationResponseDto] }) allocations: AllocationResponseDto[];

  @ApiProperty({ example: 'APPROVED' }) requestStatus: string;

  @ApiProperty({ example: 'Two allocations confirmed.' }) message: string;
}

export class AutoAllocationDecisionDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'uuid' }) resourceRequestId: string;
  @ApiProperty({ format: 'uuid' }) actorId: string;
  @ApiProperty({ type: [String] }) selectedEmployeeIds: string[];
  @ApiProperty({ type: [String] }) allocationIds: string[];
  @ApiProperty({ type: 'object', additionalProperties: true }) candidateScores: Record<string, unknown>;
  @ApiProperty({ example: 3 }) requestedHeadcount: number;
  @ApiProperty({ example: 2 }) remainingPositions: number;
  @ApiProperty({ example: 2 }) createdAllocationCount: number;
  @ApiProperty({ example: 0 }) unfilledPositions: number;
  @ApiProperty({ nullable: true }) notes: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) createdAt: string;
  @ApiProperty({ type: AllocationHistoryActorDto }) actor: AllocationHistoryActorDto;
}

/** Response for GET /allocations/matches/:resourceRequestId. */
export class MatchingResponseDto {
  @ApiProperty({ format: 'uuid', example: 'b1f4d1a2-6f1a-4b1f-9b6c-2d9f0a4d5e6f' })
  resourceRequestId: string;

  @ApiProperty({ type: [MatchingCandidateDto] })
  candidates: MatchingCandidateDto[];
}
