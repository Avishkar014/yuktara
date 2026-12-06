import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  CertificationLevel,
  RequestStatus,
  Shift,
  WorkMode,
} from '@prisma/client';

/** Employee record returned by employee management endpoints. */
export class EmployeeResponseDto {
  @ApiProperty({ format: 'uuid', example: '6c7e6e2e-0b6a-4e1a-9a1c-7f5c9b7f6d21' })
  id: string;

  @ApiProperty({ example: 'E1001' })
  employeeNumber: string;

  @ApiProperty({ example: 'Asha' })
  firstName: string;

  @ApiProperty({ example: 'Rao' })
  lastName: string;

  @ApiProperty({ format: 'email', example: 'employee@example.com' })
  email: string;

  @ApiProperty({ nullable: true, example: '+91-9000000001' })
  phone: string | null;

  @ApiProperty({ nullable: true, example: 'Senior Engineer' })
  title: string | null;

  @ApiProperty({ enum: WorkMode, enumName: 'WorkMode' })
  workMode: WorkMode;

  @ApiProperty({ enum: Shift, enumName: 'Shift', nullable: true })
  shift: Shift | null;

  @ApiProperty({ nullable: true, example: 'Bengaluru' })
  location: string | null;

  @ApiProperty({ example: 100, minimum: 0, maximum: 100 })
  availabilityPercentage: number;

  @ApiProperty({ type: String, format: 'date-time', example: '2024-01-15T00:00:00.000Z' })
  hireDate: string;

  @ApiProperty({ example: 'ACTIVE', description: 'Employee lifecycle status' })
  status: string;

  @ApiProperty({ format: 'uuid', nullable: true, example: 'c2a3b4c5-d6e7-4f8a-9b0c-1d2e3f4a5b6c' })
  currentAllocationId: string | null;

  @ApiProperty({ nullable: true, example: 'Cloud platform modernization' })
  careerInterests: string | null;
}

/** Employee-to-skill assignment. */
export class EmployeeSkillResponseDto {
  @ApiProperty({ format: 'uuid', example: '7d8e9f0a-1b2c-4d3e-8f4a-5b6c7d8e9f0a' })
  id: string;

  @ApiProperty({ format: 'uuid', example: '6c7e6e2e-0b6a-4e1a-9a1c-7f5c9b7f6d21' })
  employeeId: string;

  @ApiProperty({ format: 'uuid', example: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d' })
  skillId: string;

  @ApiProperty({ example: 4, minimum: 1, maximum: 5 })
  proficiencyLevel: number;

  @ApiProperty({ nullable: true, example: 6, minimum: 0 })
  yearsOfExperience: number | null;

  @ApiProperty({ example: false })
  primarySkill: boolean;
}

/** Skill catalog entry embedded in an employee profile. */
export class EmployeeSkillCatalogResponseDto {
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

/** Employee skill assignment with its catalog skill. */
export class EmployeeSkillDetailResponseDto extends EmployeeSkillResponseDto {
  @ApiProperty({ type: EmployeeSkillCatalogResponseDto })
  skill: EmployeeSkillCatalogResponseDto;
}

/** Employee certification. */
export class CertificationResponseDto {
  @ApiProperty({ format: 'uuid', example: '8e9f0a1b-2c3d-4e4f-9a5b-6c7d8e9f0a1b' })
  id: string;

  @ApiProperty({ format: 'uuid', example: '6c7e6e2e-0b6a-4e1a-9a1c-7f5c9b7f6d21' })
  employeeId: string;

  @ApiProperty({ example: 'AWS Solutions Architect' })
  name: string;

  @ApiProperty({ nullable: true, example: 'Example Certification Institute' })
  issuingOrganization: string | null;

  @ApiProperty({ type: String, format: 'date-time', example: '2025-01-01T00:00:00.000Z' })
  issueDate: string;

  @ApiProperty({ type: String, format: 'date-time', example: '2027-01-01T00:00:00.000Z' })
  expiryDate: string;

  @ApiProperty({ enum: CertificationLevel, enumName: 'CertificationLevel', nullable: true })
  level: CertificationLevel | null;

  @ApiProperty({ example: 'ACTIVE' })
  status: string;

  @ApiProperty({ nullable: true, example: 'Renewal planned' })
  notes: string | null;
}

export class EmployeeDomainExperienceResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  employeeId: string;

  @ApiProperty({ example: 'Banking and financial services' })
  domain: string;

  @ApiProperty({ minimum: 0, maximum: 80 })
  yearsOfExperience: number;

  @ApiProperty({ nullable: true })
  evidenceProjectReference: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt: string;
}

export class EmployeePreferenceResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  employeeId: string;

  @ApiProperty({ type: [String] })
  preferredLocations: string[];

  @ApiProperty({ enum: WorkMode, enumName: 'WorkMode', isArray: true })
  preferredWorkModes: WorkMode[];

  @ApiProperty({ type: [String] })
  preferredDomains: string[];

  @ApiProperty({ type: [String] })
  preferredRoles: string[];
}

/** Project embedded in employee allocation details. */
export class EmployeeAllocationProjectDto {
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

/** Resource request embedded in employee allocation details. */
export class EmployeeAllocationRequestDto {
  @ApiProperty({ format: 'uuid', example: 'b1f4d1a2-6f1a-4b1f-9b6c-2d9f0a4d5e6f' })
  id: string;

  @ApiProperty({ format: 'uuid', example: '3fa85f64-5717-4562-b3fc-2c963f66afa6' })
  projectId: string;

  @ApiProperty({ format: 'uuid', nullable: true, example: 'a3bb189e-8bf9-3888-9912-ace4e6543002' })
  requesterId: string | null;

  @ApiProperty({ example: 'Senior Backend Engineer' })
  title: string;

  @ApiProperty({ nullable: true })
  description: string | null;

  @ApiProperty({ example: 2 })
  headcount: number;

  @ApiProperty({ nullable: true, example: '5+ years' })
  experienceRange: string | null;

  @ApiProperty({ nullable: true })
  mandatoryCertificationName: string | null;

  @ApiProperty({ nullable: true })
  requiredDomain: string | null;

  @ApiProperty({ type: [String] })
  preferredDomains: string[];

  @ApiProperty({ example: 100 })
  allocationPercentage: number;

  @ApiProperty({ type: String, format: 'date-time' })
  dateRangeStart: string;

  @ApiProperty({ type: String, format: 'date-time' })
  dateRangeEnd: string;

  @ApiProperty({ enum: WorkMode, enumName: 'WorkMode' })
  workMode: WorkMode;

  @ApiProperty({ example: 'Bengaluru' })
  location: string;

  @ApiProperty({ enum: Shift, enumName: 'Shift', nullable: true })
  shift: Shift | null;

  @ApiProperty({ example: 5 })
  priority: number;

  @ApiProperty({ nullable: true })
  billingStatus: string | null;

  @ApiProperty({ nullable: true })
  businessJustification: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  expectedFulfillmentDate: string | null;

  @ApiProperty({ enum: RequestStatus, enumName: 'RequestStatus' })
  status: RequestStatus;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt: string;

  @ApiProperty({ type: EmployeeAllocationProjectDto })
  project: EmployeeAllocationProjectDto;
}

/** Allocation embedded in a detailed employee profile. */
export class EmployeeAllocationResponseDto {
  @ApiProperty({ format: 'uuid', example: 'c2a3b4c5-d6e7-4f8a-9b0c-1d2e3f4a5b6c' })
  id: string;

  @ApiProperty({ format: 'uuid', example: '6c7e6e2e-0b6a-4e1a-9a1c-7f5c9b7f6d21' })
  employeeId: string;

  @ApiProperty({ format: 'uuid', nullable: true, example: 'b1f4d1a2-6f1a-4b1f-9b6c-2d9f0a4d5e6f' })
  resourceRequestId: string | null;

  @ApiProperty({ example: 50, minimum: 1, maximum: 100 })
  allocationPercentage: number;

  @ApiProperty({ type: String, format: 'date-time' })
  startDate: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  endDate: string | null;

  @ApiProperty({ nullable: true, example: 'Planned project allocation' })
  notes: string | null;

  @ApiProperty({ example: 'CONFIRMED' })
  status: string;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt: string;

  @ApiProperty({ type: EmployeeAllocationRequestDto, nullable: true })
  resourceRequest: EmployeeAllocationRequestDto | null;
}

/** Profile completeness summary. */
export class EmployeeProfileCompletenessResponseDto {
  @ApiProperty({ example: 80, minimum: 0, maximum: 100 })
  completionPercentage: number;

  @ApiProperty({ example: 8 })
  completedItems: number;

  @ApiProperty({ example: 10 })
  totalItems: number;

  @ApiProperty({ type: [String], example: ['Shift', 'At least one certification'] })
  missingInformation: string[];

  @ApiProperty({
    type: [String],
    example: ['No skills have been added to the profile.'],
  })
  missingSkills: string[];
}

/** Employee profile with related skills, certifications, allocations, and completeness. */
export class EmployeeProfileResponseDto extends EmployeeResponseDto {
  @ApiProperty({ type: [EmployeeSkillDetailResponseDto] })
  skills: EmployeeSkillDetailResponseDto[];

  @ApiProperty({ type: [CertificationResponseDto] })
  certifications: CertificationResponseDto[];

  @ApiProperty({ type: [EmployeeDomainExperienceResponseDto] })
  domainExperiences: EmployeeDomainExperienceResponseDto[];

  @ApiProperty({ type: EmployeePreferenceResponseDto, nullable: true })
  preference: EmployeePreferenceResponseDto | null;

  @ApiProperty({ type: [EmployeeAllocationResponseDto] })
  allocations: EmployeeAllocationResponseDto[];

  @ApiProperty({ type: EmployeeProfileCompletenessResponseDto })
  profileCompleteness: EmployeeProfileCompletenessResponseDto;
}

/** Self-service profile returned after an update. */
export class EmployeeSelfProfileResponseDto extends EmployeeResponseDto {
  @ApiProperty({ type: [EmployeeSkillDetailResponseDto] })
  skills: EmployeeSkillDetailResponseDto[];

  @ApiProperty({ type: [CertificationResponseDto] })
  certifications: CertificationResponseDto[];

  @ApiProperty({ type: [EmployeeDomainExperienceResponseDto] })
  domainExperiences: EmployeeDomainExperienceResponseDto[];

  @ApiProperty({ type: EmployeePreferenceResponseDto, nullable: true })
  preference: EmployeePreferenceResponseDto | null;

  @ApiProperty({ type: EmployeeProfileCompletenessResponseDto })
  profileCompleteness: EmployeeProfileCompletenessResponseDto;
}

/** Paginated employee list. */
export class EmployeeListResponseDto {
  @ApiProperty({ type: [EmployeeResponseDto] })
  data: EmployeeResponseDto[];

  @ApiProperty({ example: 1, minimum: 1 })
  page: number;

  @ApiProperty({ example: 10, minimum: 1 })
  limit: number;

  @ApiProperty({ example: 24 })
  total: number;

  @ApiProperty({ example: 3 })
  totalPages: number;
}

/** Per-row validation issue in a bulk-import report. */
export class BulkImportIssueDto {
  @ApiProperty({ example: 3 })
  row: number;

  @ApiPropertyOptional({ nullable: true, example: 'email' })
  field?: string;

  @ApiProperty({ example: 'email is required' })
  message: string;
}

/** Per-row validation result in a bulk-import preview. */
export class BulkImportValidationRowDto {
  @ApiProperty({ example: 3 })
  row: number;

  @ApiProperty({ example: 'E1001' })
  employeeNumber: string;

  @ApiProperty({ example: false })
  valid: boolean;

  @ApiProperty({ type: [BulkImportIssueDto] })
  errors: BulkImportIssueDto[];

  @ApiProperty({ type: [BulkImportIssueDto] })
  warnings: BulkImportIssueDto[];
}

/** Validation preview returned by POST /employees/bulk-import/preview. */
export class BulkImportValidationResponseDto {
  @ApiProperty({ example: 'employees.csv' })
  fileName: string;

  @ApiProperty({ example: 10 })
  totalRows: number;

  @ApiProperty({ example: 8 })
  validRows: number;

  @ApiProperty({ example: 2 })
  invalidRows: number;

  @ApiProperty({ example: 7 })
  employeeCount: number;

  @ApiProperty({ type: [BulkImportValidationRowDto] })
  results: BulkImportValidationRowDto[];

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Internal employee groups derived from the uploaded rows',
  })
  groups: Record<string, unknown>[];
}

/** Per-row processing result in a bulk-import report. */
export class BulkImportProcessedRowDto {
  @ApiProperty({ example: 3 })
  row: number;

  @ApiProperty({ example: 'E1001' })
  employeeNumber: string;

  @ApiProperty({
    enum: ['PROCESSED', 'VALIDATION_FAILED', 'PROCESSING_FAILED', 'SKIPPED_EXISTING_DATA'],
  })
  status: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true, example: '6c7e6e2e-0b6a-4e1a-9a1c-7f5c9b7f6d21' })
  employeeId?: string;

  @ApiProperty({ type: [BulkImportIssueDto] })
  errors: BulkImportIssueDto[];

  @ApiProperty({ type: [BulkImportIssueDto] })
  warnings: BulkImportIssueDto[];
}

/** Import report returned by POST /employees/bulk-import/process. */
export class BulkImportReportResponseDto {
  @ApiProperty({ example: 'employees.csv' })
  fileName: string;

  @ApiProperty({ example: 10 })
  totalRows: number;

  @ApiProperty({ example: 8 })
  validRows: number;

  @ApiProperty({ example: 2 })
  invalidRows: number;

  @ApiProperty({ example: 7 })
  processedRows: number;

  @ApiProperty({ example: 1 })
  failedProcessingRows: number;

  @ApiProperty({ example: 3 })
  employeesCreated: number;

  @ApiProperty({ example: 2 })
  employeesExtended: number;

  @ApiProperty({ example: 4 })
  skillsAdded: number;

  @ApiProperty({ example: 2 })
  certificationsAdded: number;

  @ApiProperty({ type: [BulkImportProcessedRowDto] })
  rows: BulkImportProcessedRowDto[];
}
