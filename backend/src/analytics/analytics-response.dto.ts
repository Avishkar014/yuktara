import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** Reporting window echoed by the dashboards (ISO-8601 UTC timestamps). */
export class DashboardPeriodDto {
  @ApiProperty({
    type: String,
    format: 'date-time',
    example: '2026-12-01T00:00:00.000Z',
    description: 'Inclusive start of the reporting window',
  })
  from: string;

  @ApiProperty({
    type: String,
    format: 'date-time',
    example: '2026-12-31T23:59:59.999Z',
    description: 'Inclusive end of the reporting window',
  })
  to: string;
}

/** Single month utilization data point. */
export class MonthlyUtilizationPointDto {
  @ApiProperty({ example: 'Dec', description: 'Month label' })
  name: string;

  @ApiProperty({
    example: 72.5,
    minimum: 0,
    maximum: 100,
    description: 'Allocated capacity as a percentage of total capacity',
  })
  utilization: number;
}

/** Aggregate headline metrics for the monthly utilization trend. */
export class MonthlyUtilizationMetricsDto {
  @ApiProperty({ example: 68.4, minimum: 0, maximum: 100 })
  averageUtilization: number;

  @ApiProperty({ example: 12, description: 'Number of projects with ACTIVE status' })
  activeProjects: number;

  @ApiProperty({
    example: 5,
    description: 'Number of resource requests in DRAFT or SUBMITTED status',
  })
  pendingRequests: number;

  @ApiProperty({
    example: 31,
    description: 'Active employees whose availability percentage is greater than zero',
  })
  availableWorkforce: number;
}

/** Response for GET /analytics/monthly-utilization. */
export class MonthlyUtilizationResponseDto {
  @ApiProperty({ type: [MonthlyUtilizationPointDto] })
  data: MonthlyUtilizationPointDto[];

  @ApiProperty({ type: MonthlyUtilizationMetricsDto })
  metrics: MonthlyUtilizationMetricsDto;
}

/** Capacity summary for the workforce dashboard. */
export class WorkforceMetricsDto {
  @ApiProperty({ example: 48, description: 'Active employees hired on or before the reporting-period end' })
  totalEmployees: number;

  @ApiProperty({ example: 4400, description: 'Sum of clamped employee availability percentage points' })
  eligibleCapacity: number;

  @ApiProperty({ example: 2860, description: 'Effective allocated capacity, clamped per employee' })
  allocatedCapacity: number;

  @ApiProperty({ example: 1540, description: 'Eligible capacity not currently allocated' })
  availableCapacity: number;

  @ApiProperty({
    example: 3010,
    description: 'Raw allocated capacity before per-employee clamping; may exceed 100% per employee',
  })
  rawAllocatedCapacity: number;

  @ApiProperty({ example: 65, minimum: 0, maximum: 100, description: 'Effective allocated capacity as a percentage of eligible capacity' })
  utilizationPercentage: number;

  @ApiProperty({ example: 12, description: 'Employees with no active allocation in the reporting window' })
  availableEmployees: number;

  @ApiProperty({ example: 20, description: 'Employees with a partial allocation in the reporting window' })
  partiallyAllocatedEmployees: number;

  @ApiProperty({ example: 16, description: 'Employees fully allocated in the reporting window' })
  fullyAllocatedEmployees: number;
}

/** Allocated capacity grouped by project. */
export class AllocationDistributionItemDto {
  @ApiProperty({ format: 'uuid', example: '3fa85f64-5717-4562-b3fc-2c963f66afa6' })
  projectId: string;

  @ApiProperty({ example: 'Apollo Portal' })
  projectName: string;

  @ApiProperty({ nullable: true, example: 'APL-01', description: 'Project code; null when no code was set' })
  projectCode: string | null;

  @ApiProperty({ nullable: true, example: 'Acme Corp', description: 'Project customer; null when no customer was set' })
  customer: string | null;

  @ApiProperty({ example: 6, description: 'Number of allocations linked to the project' })
  employeeCount: number;

  @ApiProperty({ example: 1250, description: 'Sum of allocated capacity percentage points for the project' })
  allocationPercentage: number;
}

/** Employee expected to become available within the reporting window. */
export class UpcomingAvailabilityItemDto {
  @ApiProperty({ format: 'uuid', example: '6c7e6e2e-0b6a-4e1a-9a1c-7f5c9b7f6d21' })
  employeeId: string;

  @ApiProperty({ example: 'Jane Doe' })
  employeeName: string;

  @ApiProperty({ nullable: true, example: 'Senior Engineer', description: 'Employee job title; null when not set' })
  title: string | null;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-20T00:00:00.000Z', description: 'Date the employee becomes available' })
  availableFrom: string;

  @ApiProperty({ example: 40, description: 'Capacity percentage points available from availableFrom' })
  availableCapacity: number;
}

/** Period in which an employee's allocations exceed 100% capacity. */
export class CapacityConflictDto {
  @ApiProperty({ format: 'uuid', example: '6c7e6e2e-0b6a-4e1a-9a1c-7f5c9b7f6d21' })
  employeeId: string;

  @ApiProperty({ example: 'Jane Doe' })
  employeeName: string;

  @ApiProperty({ nullable: true, example: 'Senior Engineer', description: 'Employee job title; null when not set' })
  title: string | null;

  @ApiProperty({ example: 120, description: 'Total allocated percentage points during the conflict window' })
  allocatedPercentage: number;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-01T00:00:00.000Z', description: 'Start of the conflict window' })
  from: string;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-31T00:00:00.000Z', description: 'End of the conflict window' })
  to: string;
}

/** Resource request awaiting approval. */
export class PendingApprovalItemDto {
  @ApiProperty({ format: 'uuid', example: 'b1f4d1a2-6f1a-4b1f-9b6c-2d9f0a4d5e6f' })
  requestId: string;

  @ApiProperty({ example: 'Senior Backend Engineer' })
  title: string;

  @ApiProperty({ example: 'Apollo Portal' })
  projectName: string;

  @ApiProperty({ example: 3, description: 'Request priority; higher values are more urgent' })
  priority: number;

  @ApiProperty({ nullable: true, type: String, format: 'date-time', example: '2026-11-20T09:00:00.000Z', description: 'Earliest persisted SUBMIT approval-history event; null when unavailable' })
  submittedAt: string | null;

  @ApiProperty({ nullable: true, example: 15, description: 'Days since submission; null when no submission event was recorded' })
  ageDays: number | null;
}

/** Pending approval summary. */
export class PendingApprovalsDto {
  @ApiProperty({ example: 4, description: 'Number of submitted requests awaiting approval' })
  total: number;

  @ApiProperty({ example: 8.5, description: 'Average age of pending requests in days' })
  averageAgeDays: number;

  @ApiProperty({ type: [PendingApprovalItemDto] })
  items: PendingApprovalItemDto[];
}

/** Request count grouped by a status or priority bucket. */
export class RequestGroupCountDto {
  @ApiProperty({ example: 'SUBMITTED', description: 'Request status or stringified priority' })
  status: string;

  @ApiProperty({ example: 7, description: 'Number of requests in the bucket' })
  count: number;
}

/** Non-terminal request whose expected fulfilment date is imminent or overdue. */
export class FulfillmentRiskItemDto {
  @ApiProperty({ format: 'uuid', example: 'b1f4d1a2-6f1a-4b1f-9b6c-2d9f0a4d5e6f' })
  requestId: string;

  @ApiProperty({ example: 'Senior Backend Engineer' })
  title: string;

  @ApiProperty({ example: 'Apollo Portal' })
  projectName: string;

  @ApiProperty({ example: 'APPROVED', description: 'Current request status' })
  status: string;

  @ApiProperty({ example: 3, description: 'Request priority; higher values are more urgent' })
  priority: number;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-20T00:00:00.000Z' })
  expectedFulfillmentDate: string;

  @ApiProperty({ example: false, description: 'True when the expected fulfilment date is in the past' })
  overdue: boolean;
}

/** Fulfilment risk summary. */
export class FulfillmentRiskDto {
  @ApiProperty({ example: 2, description: 'Number of requests at fulfilment risk' })
  total: number;

  @ApiProperty({ example: 1, description: 'Number of overdue requests at fulfilment risk' })
  overdue: number;

  @ApiProperty({ type: [FulfillmentRiskItemDto] })
  items: FulfillmentRiskItemDto[];
}

/** Request statistics for the reporting window. */
export class DashboardRequestsDto {
  @ApiProperty({ example: 18, description: 'Requests created within the reporting window' })
  total: number;

  @ApiProperty({ type: PendingApprovalsDto })
  pendingApprovals: PendingApprovalsDto;

  @ApiProperty({ type: [RequestGroupCountDto], description: 'Request counts grouped by status' })
  byStatus: RequestGroupCountDto[];

  @ApiProperty({ type: [RequestGroupCountDto], description: 'Request counts grouped by stringified priority' })
  byPriority: RequestGroupCountDto[];

  @ApiProperty({ type: FulfillmentRiskDto })
  fulfillmentRisk: FulfillmentRiskDto;
}

/** Confirmed allocation ending within the reporting window. */
export class UpcomingAllocationEndDto {
  @ApiProperty({ format: 'uuid', example: 'c2a3b4c5-d6e7-4f8a-9b0c-1d2e3f4a5b6c' })
  allocationId: string;

  @ApiProperty({ format: 'uuid', example: '6c7e6e2e-0b6a-4e1a-9a1c-7f5c9b7f6d21' })
  employeeId: string;

  @ApiProperty({ example: 'Jane Doe' })
  employeeName: string;

  @ApiProperty({ example: 'Apollo Portal', description: 'Request project name; falls back to "Unassigned allocation"' })
  projectName: string;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-31T00:00:00.000Z' })
  endDate: string;

  @ApiProperty({ example: 50, description: 'Allocated capacity percentage points' })
  allocationPercentage: number;
}

/** Response for GET /analytics/workforce. */
export class WorkforceDashboardResponseDto {
  @ApiProperty({ type: DashboardPeriodDto })
  period: DashboardPeriodDto;

  @ApiProperty({ type: WorkforceMetricsDto })
  workforce: WorkforceMetricsDto;

  @ApiProperty({ type: [MonthlyUtilizationPointDto] })
  utilizationTrend: MonthlyUtilizationPointDto[];

  @ApiProperty({ type: [AllocationDistributionItemDto] })
  allocationDistribution: AllocationDistributionItemDto[];

  @ApiProperty({ type: [UpcomingAvailabilityItemDto] })
  upcomingAvailability: UpcomingAvailabilityItemDto[];

  @ApiProperty({ type: [CapacityConflictDto] })
  conflicts: CapacityConflictDto[];

  @ApiProperty({ type: DashboardRequestsDto })
  requests: DashboardRequestsDto;

  @ApiProperty({ type: [UpcomingAllocationEndDto] })
  upcomingAllocationEnds: UpcomingAllocationEndDto[];

  @ApiProperty({
    type: [String],
    example: [
      'Employee states are measured at the inclusive reporting-period end.',
    ],
    description: 'Calculation assumptions applied to this response',
  })
  assumptions: string[];
}

/** Skill summary attached to the caller's own profile. */
export class EmployeeSkillDto {
  @ApiProperty({ format: 'uuid', example: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d' })
  id: string;

  @ApiProperty({ example: 'TypeScript' })
  name: string;

  @ApiProperty({ example: 4, description: 'Proficiency level on the skill level scale' })
  proficiencyLevel: number;

  @ApiProperty({ nullable: true, example: 5, description: 'Years of experience; null when not recorded' })
  yearsOfExperience: number | null;
}

/** Profile completeness summary for the caller's own profile. */
export class EmployeeProfileDto {
  @ApiProperty({ example: 80, minimum: 0, maximum: 100 })
  completionPercentage: number;

  @ApiProperty({ example: 8, description: 'Number of completed checklist items' })
  completedItems: number;

  @ApiProperty({ example: 10, description: 'Total number of checklist items' })
  totalItems: number;

  @ApiProperty({ type: [String], example: ['Shift', 'At least one certification'], description: 'Checklist items that are still missing' })
  missingInformation: string[];

  @ApiProperty({ type: [String], example: [], description: 'Messages describing missing skills' })
  missingSkills: string[];

  @ApiProperty({ type: [EmployeeSkillDto] })
  skills: EmployeeSkillDto[];
}

/** Allocation shown on the personal dashboard. */
export class EmployeeAllocationDto {
  @ApiProperty({ format: 'uuid', example: 'c2a3b4c5-d6e7-4f8a-9b0c-1d2e3f4a5b6c' })
  id: string;

  @ApiProperty({ format: 'uuid', example: 'b1f4d1a2-6f1a-4b1f-9b6c-2d9f0a4d5e6f' })
  resourceRequestId: string;

  @ApiProperty({ example: 'Senior Backend Engineer', description: 'Request title; falls back to "Unassigned allocation"' })
  title: string;

  @ApiProperty({ nullable: true, format: 'uuid', example: '3fa85f64-5717-4562-b3fc-2c963f66afa6', description: 'Linked project UUID; null when the request has no project' })
  projectId: string | null;

  @ApiProperty({ example: 'Apollo Portal', description: 'Project name; falls back to "Unassigned"' })
  projectName: string;

  @ApiProperty({ nullable: true, example: 'Acme Corp', description: 'Project customer; null when not set' })
  customer: string | null;

  @ApiProperty({ example: 50, description: 'Allocated capacity percentage points' })
  allocationPercentage: number;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-01T00:00:00.000Z' })
  startDate: string;

  @ApiProperty({ nullable: true, type: String, format: 'date-time', example: '2026-12-31T23:59:59.999Z', description: 'End of the allocation; null while open-ended' })
  endDate: string | null;

  @ApiProperty({ example: 'CONFIRMED', description: 'Allocation status' })
  status: string;
}

/** Allocation split for the caller's own profile. */
export class EmployeeAllocationsDto {
  @ApiProperty({ type: [EmployeeAllocationDto], description: 'Allocations active at the current instant' })
  current: EmployeeAllocationDto[];

  @ApiProperty({ type: [EmployeeAllocationDto], description: 'Allocations that start in the future' })
  future: EmployeeAllocationDto[];

  @ApiProperty({ example: 50, description: 'Available capacity percentage points, floored at zero' })
  availableCapacity: number;

  @ApiProperty({ example: 50, description: 'Capacity percentage points allocated by current allocations' })
  currentAllocatedPercentage: number;

  @ApiProperty({ example: false, description: 'True when current allocations exceed 100% capacity' })
  capacityConflict: boolean;
}

/** Certification expiring on or before the reporting-period end. */
export class CertificationAlertDto {
  @ApiProperty({ format: 'uuid', example: 'd3b4c5d6-e7f8-4a9b-8c0d-2e3f4a5b6c7d' })
  id: string;

  @ApiProperty({ example: 'AWS Solutions Architect' })
  name: string;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-20T00:00:00.000Z' })
  expiryDate: string;

  @ApiProperty({ example: 'ACTIVE', description: 'Stored certification status' })
  status: string;

  @ApiProperty({ example: false, description: 'True when the certification has already expired' })
  expired: boolean;
}

/** Approved opportunity matching the caller's skills. */
export class OpportunityItemDto {
  @ApiProperty({ format: 'uuid', example: 'b1f4d1a2-6f1a-4b1f-9b6c-2d9f0a4d5e6f' })
  id: string;

  @ApiProperty({ example: 'Senior Backend Engineer' })
  title: string;

  @ApiProperty({ example: 'Apollo Portal' })
  projectName: string;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-01T00:00:00.000Z' })
  dateRangeStart: string;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-31T23:59:59.999Z' })
  dateRangeEnd: string;

  @ApiProperty({ example: 50, description: 'Requested allocation percentage points' })
  allocationPercentage: number;
}

/** Opportunity section of the personal dashboard. */
export class OpportunitiesDto {
  @ApiProperty({ example: true, description: 'True when the caller holds requests.read and allocations.read permissions' })
  authorized: boolean;

  @ApiProperty({ type: [OpportunityItemDto], description: 'Approved requests matching the caller mandatory skill requirements (max 10)' })
  items: OpportunityItemDto[];
}

/** Response for GET /analytics/employee. */
export class EmployeeDashboardResponseDto {
  @ApiProperty({ type: DashboardPeriodDto })
  period: DashboardPeriodDto;

  @ApiProperty({ type: EmployeeProfileDto })
  profile: EmployeeProfileDto;

  @ApiProperty({ type: EmployeeAllocationsDto })
  allocations: EmployeeAllocationsDto;

  @ApiProperty({ type: [CertificationAlertDto] })
  certificationAlerts: CertificationAlertDto[];

  @ApiProperty({ type: OpportunitiesDto })
  opportunities: OpportunitiesDto;

  @ApiProperty({
    type: [String],
    example: [
      'Available capacity is profile availability minus allocations active now, floored at zero.',
    ],
    description: 'Calculation assumptions applied to this response',
  })
  assumptions: string[];
}
