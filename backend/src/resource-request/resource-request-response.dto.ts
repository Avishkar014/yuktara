import { ApiProperty } from '@nestjs/swagger';
import {
  ApprovalAction,
  InterviewStatus,
  RequestStatus,
  Shift,
  WorkMode,
} from '@prisma/client';

/** Project embedded in resource-request responses. */
export class ResourceRequestProjectDto {
  @ApiProperty({ format: 'uuid', example: '3fa85f64-5717-4562-b3fc-2c963f66afa6' })
  id: string;

  @ApiProperty({ example: 'Apollo Portal' })
  name: string;

  @ApiProperty({ nullable: true, example: 'APL-01' })
  code: string | null;

  @ApiProperty({ nullable: true, example: 'Acme Corp' })
  customer: string | null;

  @ApiProperty({ nullable: true, example: 'Customer-facing delivery portal' })
  description: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true, example: '2026-12-08T00:00:00.000Z' })
  startDate: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true, example: '2027-06-30T00:00:00.000Z' })
  endDate: string | null;

  @ApiProperty({ example: 'ACTIVE' })
  status: string;
}

/** Skill catalog entry embedded in a request skill requirement. */
export class ResourceRequestSkillCatalogDto {
  @ApiProperty({ format: 'uuid', example: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d' })
  id: string;

  @ApiProperty({ example: 'TypeScript' })
  name: string;

  @ApiProperty({ nullable: true, example: 'Programming languages' })
  description: string | null;

  @ApiProperty({ example: 'Technical' })
  category: string;

  @ApiProperty({ example: '1-5' })
  levelScale: string;
}

/** Skill requirement attached to a resource request. */
export class ResourceRequestSkillRequirementDto {
  @ApiProperty({ format: 'uuid', example: '5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d' })
  id: string;

  @ApiProperty({ format: 'uuid', example: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d' })
  skillId: string;

  @ApiProperty({ example: true, description: 'True for mandatory requirements; false for preferred requirements' })
  mandatory: boolean;

  @ApiProperty({ example: 3, minimum: 1, maximum: 5 })
  minimumProficiency: number;

  @ApiProperty({ format: 'uuid', example: 'b1f4d1a2-6f1a-4b1f-9b6c-2d9f0a4d5e6f' })
  resourceRequestId: string;

}

/** Skill requirement with its embedded catalog skill. */
export class ResourceRequestSkillResponseDto extends ResourceRequestSkillRequirementDto {
  @ApiProperty({ type: ResourceRequestSkillCatalogDto })
  skill: ResourceRequestSkillCatalogDto;
}

/** Core resource-request record returned by create and update operations. */
export class ResourceRequestResponseDto {
  @ApiProperty({ format: 'uuid', example: 'b1f4d1a2-6f1a-4b1f-9b6c-2d9f0a4d5e6f' })
  id: string;

  @ApiProperty({ format: 'uuid', example: '3fa85f64-5717-4562-b3fc-2c963f66afa6' })
  projectId: string;

  @ApiProperty({ format: 'uuid', nullable: true, example: 'a3bb189e-8bf9-3888-9912-ace4e6543002' })
  requesterId: string | null;

  @ApiProperty({ example: 'Senior Backend Engineer' })
  title: string;

  @ApiProperty({ nullable: true, example: 'Backend engineers for the Apollo portal' })
  description: string | null;

  @ApiProperty({ example: 2, minimum: 1 })
  headcount: number;

  @ApiProperty({ nullable: true, example: '5+ years' })
  experienceRange: string | null;

  @ApiProperty({ nullable: true, example: 'AWS Solutions Architect' })
  mandatoryCertificationName: string | null;

  @ApiProperty({ nullable: true, example: 'Banking and financial services' })
  requiredDomain: string | null;

  @ApiProperty({ type: [String] })
  preferredDomains: string[];

  @ApiProperty({ example: 100, minimum: 1, maximum: 100 })
  allocationPercentage: number;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-10T00:00:00.000Z' })
  dateRangeStart: string;

  @ApiProperty({ type: String, format: 'date-time', example: '2027-01-10T00:00:00.000Z' })
  dateRangeEnd: string;

  @ApiProperty({ enum: WorkMode, enumName: 'WorkMode' })
  workMode: WorkMode;

  @ApiProperty({ example: 'Bengaluru' })
  location: string;

  @ApiProperty({ enum: Shift, enumName: 'Shift', nullable: true })
  shift: Shift | null;

  @ApiProperty({ example: 5, minimum: 1, description: 'Lower values represent higher priority' })
  priority: number;

  @ApiProperty({ nullable: true, example: 'Billable' })
  billingStatus: string | null;

  @ApiProperty({ nullable: true, example: 'Required for the Apollo delivery milestone' })
  businessJustification: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true, example: '2026-12-20T00:00:00.000Z' })
  expectedFulfillmentDate: string | null;

  @ApiProperty({ example: false })
  interviewRequired: boolean;

  @ApiProperty({ enum: InterviewStatus, enumName: 'InterviewStatus' })
  interviewStatus: InterviewStatus;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  interviewScheduledAt: string | null;

  @ApiProperty({ nullable: true })
  interviewOutcome: string | null;

  @ApiProperty({ enum: RequestStatus, enumName: 'RequestStatus' })
  status: RequestStatus;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-05T09:15:30.000Z' })
  createdAt: string;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-05T10:15:30.000Z' })
  updatedAt: string;
}

/** Resource request with its project and skill requirements. */
export class ResourceRequestDetailResponseDto extends ResourceRequestResponseDto {
  @ApiProperty({ type: ResourceRequestProjectDto })
  project: ResourceRequestProjectDto;

  @ApiProperty({ type: [ResourceRequestSkillResponseDto] })
  resourceRequestSkills: ResourceRequestSkillResponseDto[];
}

/** Paginated resource-request list. */
export class ResourceRequestListResponseDto {
  @ApiProperty({ type: [ResourceRequestDetailResponseDto] })
  data: ResourceRequestDetailResponseDto[];

  @ApiProperty({ example: 1, minimum: 1 })
  page: number;

  @ApiProperty({ example: 10, minimum: 1, maximum: 100 })
  limit: number;

  @ApiProperty({ example: 18 })
  total: number;

  @ApiProperty({ example: 2 })
  totalPages: number;
}

/** Approval-history entry for a resource request. */
export class ApprovalHistoryResponseDto {
  @ApiProperty({ format: 'uuid', example: 'e4f5a6b7-c8d9-4e0f-9a1b-2c3d4e5f6a7b' })
  id: string;

  @ApiProperty({ format: 'uuid', example: 'b1f4d1a2-6f1a-4b1f-9b6c-2d9f0a4d5e6f' })
  resourceRequestId: string;

  @ApiProperty({ enum: RequestStatus, enumName: 'RequestStatus' })
  previousStatus: RequestStatus;

  @ApiProperty({ enum: RequestStatus, enumName: 'RequestStatus' })
  newStatus: RequestStatus;

  @ApiProperty({ enum: ApprovalAction, enumName: 'ApprovalAction' })
  action: ApprovalAction;

  @ApiProperty({ format: 'uuid', example: 'a3bb189e-8bf9-3888-9912-ace4e6543002' })
  actorId: string | null;

  @ApiProperty({ example: 'Resource Manager' })
  actorDisplayName: string;

  @ApiProperty({ format: 'email', example: 'resource.manager@example.com' })
  actorEmail: string;

  @ApiProperty({ nullable: true, example: 'Approved for the planned delivery window' })
  comment: string | null;

  @ApiProperty({ nullable: true, example: 'Required certification could not be verified' })
  rejectionReason: string | null;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-05T10:15:30.000Z' })
  createdAt: string;
}

/** Resource request returned after a status transition. */
export class ResourceRequestStatusResponseDto extends ResourceRequestDetailResponseDto {
  @ApiProperty({ type: ApprovalHistoryResponseDto })
  lastApproval: ApprovalHistoryResponseDto;
}

/** Result of removing a resource-request skill requirement. */
export class ResourceRequestSkillRemovalResponseDto {
  @ApiProperty({ example: true })
  success: boolean;
}

export class ResourceRequestInterviewResponseDto extends ResourceRequestResponseDto {}

export class ResourceRequestExpirySweepResponseDto {
  @ApiProperty({ example: 2 })
  expiredCount: number;

  @ApiProperty({ type: [String], format: 'uuid' })
  expiredRequestIds: string[];

  @ApiProperty({ example: 30 })
  graceDays: number;

  @ApiProperty({ type: String, format: 'date-time' })
  cutoff: string;
}
