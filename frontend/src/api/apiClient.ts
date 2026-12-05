
import axios, { type AxiosInstance } from "axios";
import { refreshSession } from "../auth/session";
import { tokenStore } from "../auth/tokenStore";

// -----------------------------------------------------------------------------
// Shared API client
// -----------------------------------------------------------------------------

export const apiClient: AxiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api",
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use(
  (config) => {
    const token = tokenStore.get();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const requestUrl = originalRequest?.url || "";
    const isAuthRequest =
      requestUrl.includes("/auth/login") || requestUrl.includes("/auth/refresh");

    if (error.response?.status === 401 && originalRequest && !isAuthRequest) {
      try {
        const session = await refreshSession();
        originalRequest.headers.Authorization = `Bearer ${session.accessToken}`;
        return apiClient(originalRequest);
      } catch {
        tokenStore.clear();
        window.dispatchEvent(new Event("yuktara-auth-expired"));
      }
    }

    return Promise.reject(error);
  }
);

export default apiClient;

// -----------------------------------------------------------------------------
// Shared enums and types
// -----------------------------------------------------------------------------

export type WorkMode = "ON_SITE" | "REMOTE" | "HYBRID";
export type Shift = "MORNING" | "AFTERNOON" | "NIGHT";
export type EmployeeStatus = "ACTIVE" | "INACTIVE";

export type CertificationLevel =
  | "INTERNAL"
  | "EXTERNAL"
  | "PROFESSIONAL";

export type CertificationStatus = "ACTIVE" | "EXPIRED" | "PENDING";

export type RequestStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "APPROVED"
  | "REJECTED"
  | "FULFILLED"
  | "CANCELLED"
  | "EXPIRED";

export type ResourceRequestCreateStatus = "DRAFT" | "SUBMITTED";

// -----------------------------------------------------------------------------
// Employee types
// -----------------------------------------------------------------------------

export interface Employee {
  id: string;
  employeeNumber: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  title?: string;
  workMode: WorkMode;
  shift: Shift;
  location?: string;
  availabilityPercentage: number;
  hireDate: string;
  status: EmployeeStatus;
  currentAllocationId?: string | null;
  careerInterests?: string | null;
  profileCompleteness?: ProfileCompleteness;
  createdAt: string;
  updatedAt: string;
  skills?: EmployeeSkill[];
  certifications?: Certification[];
}

export interface EmployeeSkill {
  id: string;
  employeeId: string;
  skillId: string;
  proficiencyLevel: number;
  yearsOfExperience?: number;
  primarySkill?: boolean;
  notes?: string;
  skill?: {
    id: string;
    name: string;
    description?: string;
  };
}

export interface SkillCatalogEntry {
  id: string;
  name: string;
  description?: string;
  category: string;
  levelScale: string;
  employeeCount: number;
}

export interface ManagedUserRole {
  id: string;
  name: string;
  description?: string | null;
  assignedAt?: string;
}

export interface ManagedUser {
  id: string;
  email: string;
  displayName: string;
  status: "ACTIVE" | "INACTIVE" | "LOCKED";
  employeeId?: string | null;
  lastLoginAt?: string | null;
  createdAt: string;
  updatedAt: string;
  roles: ManagedUserRole[];
}

export interface UserRoleDefinition {
  id: string;
  name: string;
  description?: string | null;
  permissions: string[];
}

export interface PermissionDefinition {
  id: string;
  key: string;
  description?: string | null;
}

export interface EmployeeFormData {
  employeeNumber: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  title?: string;
  workMode?: WorkMode;
  shift?: Shift;
  location?: string;
  availabilityPercentage?: number;
  hireDate?: string | Date;
  currentAllocationId?: string | null;
  careerInterests?: string;
}

export interface ProfileCompleteness {
  completionPercentage: number;
  completedItems: number;
  totalItems: number;
  missingInformation: string[];
  missingSkills: string[];
}

export interface EmployeeProjectHistory {
  id: string;
  startDate: string;
  endDate?: string | null;
  status: AllocationStatus;
  allocationPercentage: number;
  resourceRequest?: {
    title?: string;
    project?: { id: string; name: string; customer?: string | null };
  } | null;
}

export interface EmployeeProfile extends Employee {
  profileCompleteness?: ProfileCompleteness;
  allocations?: EmployeeProjectHistory[];
}

export interface EmployeeListParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: EmployeeStatus;
}

export interface EmployeeListResponse {
  data: Employee[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AddSkillDto {
  skillId: string;
  proficiencyLevel: number;
  yearsOfExperience?: number;
  primarySkill?: boolean;
  notes?: string;
}

export interface UpdateSkillProficiencyDto {
  proficiencyLevel?: number;
  yearsOfExperience?: number;
}

export interface Certification {
  id: string;
  employeeId: string;
  name: string;
  issuingOrganization?: string;
  issueDate: string;
  expiryDate?: string | null;
  level: CertificationLevel;
  status: CertificationStatus;
  notes?: string;
}

export interface AddCertificationDto {
  name: string;
  issuingOrganization?: string;
  issueDate: Date | string;
  expiryDate?: Date | string;
  level?: CertificationLevel;
  status?: CertificationStatus;
  notes?: string;
}

export interface UpdateCertificationDto {
  name?: string;
  issuingOrganization?: string;
  issueDate?: Date | string;
  expiryDate?: Date | string;
  level?: CertificationLevel;
  status?: CertificationStatus;
  notes?: string;
}

// -----------------------------------------------------------------------------
// Employee API
// -----------------------------------------------------------------------------

export const employeeApi = {
  createEmployee: (data: EmployeeFormData) =>
    apiClient.post<Employee>("/employees", data),

  updateEmployee: (id: string, data: Partial<EmployeeFormData>) =>
    apiClient.put<Employee>(`/employees/${id}`, data),

  getEmployeeById: (id: string) =>
    apiClient.get<Employee>(`/employees/${id}`),

  listEmployees: (params: EmployeeListParams) =>
    apiClient.get<EmployeeListResponse>("/employees", { params }),

  getMyProfile: () => apiClient.get<EmployeeProfile>("/employees/me"),
  updateMyProfile: (data: {
    phone?: string;
    workMode?: WorkMode;
    shift?: Shift;
    location?: string;
    availabilityPercentage?: number;
    careerInterests?: string;
  }) => apiClient.patch<EmployeeProfile>("/employees/me", data),
  getMyProfileCompleteness: () =>
    apiClient.get<ProfileCompleteness>("/employees/me/profile-completeness"),
  activateEmployee: (id: string) =>
    apiClient.post<Employee>(`/employees/${id}/activate`),
  removeCertification: (employeeId: string, certId: string) =>
    apiClient.delete(`/employees/${employeeId}/certifications/${certId}`),
  addMySkill: (data: AddSkillDto) =>
    apiClient.post<EmployeeSkill>("/employees/me/skills", data),
  updateMySkill: (
    skillId: string,
    data: UpdateSkillProficiencyDto,
  ) => apiClient.put<EmployeeSkill>(`/employees/me/skills/${skillId}/proficiency`, data),
  removeMySkill: (skillId: string) =>
    apiClient.delete(`/employees/me/skills/${skillId}`),
  addMyCertification: (data: AddCertificationDto) =>
    apiClient.post<Certification>("/employees/me/certifications", data),
  updateMyCertification: (certId: string, data: UpdateCertificationDto) =>
    apiClient.put<Certification>(`/employees/me/certifications/${certId}`, data),
  removeMyCertification: (certId: string) =>
    apiClient.delete(`/employees/me/certifications/${certId}`),

  addEmployeeSkill: (
    employeeId: string,
    skillId: string,
    proficiencyLevel: number,
    yearsOfExperience?: number,
    primarySkill?: boolean
  ) => {
    const normalizedYears =
      yearsOfExperience === undefined
        ? undefined
        : Number(yearsOfExperience);
    return apiClient.post(`/employees/${employeeId}/skills`, {
      skillId,
      proficiencyLevel: Number(proficiencyLevel),
      ...(normalizedYears !== undefined &&
        Number.isFinite(normalizedYears) && { yearsOfExperience: normalizedYears }),
      ...(primarySkill !== undefined && { primarySkill: Boolean(primarySkill) }),
    } satisfies AddSkillDto);
  },

  updateEmployeeSkillProficiency: (
    employeeId: string,
    skillId: string,
    proficiencyLevel: number,
    yearsOfExperience?: number
  ) =>
    apiClient.put(
      `/employees/${employeeId}/skills/${skillId}/proficiency`,
      {
        proficiencyLevel,
        yearsOfExperience,
      } satisfies UpdateSkillProficiencyDto
    ),

  removeEmployeeSkill: (employeeId: string, skillId: string) =>
    apiClient.delete(
      `/employees/${employeeId}/skills/${skillId}`
    ),

  addCertification: (
    employeeId: string,
    certification: AddCertificationDto
  ) =>
    apiClient.post<Certification>(
      `/employees/${employeeId}/certifications`,
      certification
    ),

  updateCertification: (
    employeeId: string,
    certId: string,
    certData: UpdateCertificationDto
  ) =>
    apiClient.put<Certification>(
      `/employees/${employeeId}/certifications/${certId}`,
      certData
    ),

  listEmployeeCertifications: (employeeId: string) =>
    apiClient.get<Certification[]>(
      `/employees/${employeeId}/certifications`
    ),

  softDeleteEmployee: (id: string) =>
    apiClient.delete<Employee>(`/employees/${id}`),
};

// -----------------------------------------------------------------------------
// Resource request types
// -----------------------------------------------------------------------------

export interface ResourceRequestSkill {
  id: string;
  skillId: string;
  skillName?: string;
  mandatory: boolean;
  minimumProficiency: number;
  skill?: { id: string; name: string; description?: string };
}

export interface ResourceRequest {
  id: string;
  projectId: string;
  title: string;
  description?: string;
  headcount: number;
  allocationPercentage: number;
  dateRangeStart: string;
  dateRangeEnd?: string | null;
  workMode: WorkMode;
  shift?: Shift | null;
  location?: string | null;
  priority: number;
  billingStatus?: string;
  businessJustification?: string;
  expectedFulfillmentDate?: string | null;
  status: RequestStatus;
  createdAt: string;
  project?: {
    id: string;
    name: string;
    customer?: string;
  };
  mandatorySkills?: ResourceRequestSkill[];
  preferredSkills?: ResourceRequestSkill[];
  resourceRequestSkills?: ResourceRequestSkill[];
  experienceRange?: string | null;
  mandatoryCertificationName?: string | null;
}

export interface ResourceRequestShortlistEntry {
  id: string;
  resourceRequestId: string;
  employeeId: string;
  shortlistedById: string;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
  employee: {
    id: string;
    employeeNumber: string;
    firstName: string;
    lastName: string;
    title?: string | null;
    workMode: WorkMode;
    shift?: Shift | null;
    location?: string | null;
    availabilityPercentage: number;
  };
  shortlistedBy: {
    id: string;
    displayName: string;
    email: string;
  };
}

export interface ResourceRequestFormData {
  title: string;
  description?: string;
  projectId: string;
  headcount: number;
  allocationPercentage: number;
  dateRangeStart: string;
  dateRangeEnd?: string;
  workMode: WorkMode;
  shift: Shift;
  location?: string;
  priority: number;
  billingStatus?: string;
  businessJustification?: string;
  expectedFulfillmentDate?: string;
  mandatoryCertificationName?: string;
  experienceRange?: string;
  status: ResourceRequestCreateStatus;
  mandatorySkills?: {
    skillId: string;
    minimumProficiency: number;
  }[];
  preferredSkills?: {
    skillId: string;
    minimumProficiency?: number;
  }[];
}

export interface ResourceRequestListParams {
  page?: number;
  limit?: number;
  status?: string;
  projectId?: string;
}

export interface UpdateResourceRequestPayload {
  title?: string;
  description?: string;
  headcount?: number;
  allocationPercentage?: number;
  dateRangeStart?: string;
  dateRangeEnd?: string;
  experienceRange?: string;
  mandatoryCertificationName?: string;
  workMode?: WorkMode;
  shift?: Shift;
  location?: string;
  priority?: number;
  billingStatus?: string;
  businessJustification?: string;
  expectedFulfillmentDate?: string;
}

export interface ResourceRequestListResponse {
  data: ResourceRequest[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface UpdateRequestStatusPayload {
  status: RequestStatus;
  comment?: string;
  rejectionReason?: string;
}

export interface ApprovalHistoryEntry {
  id: string;
  resourceRequestId: string;
  previousStatus: RequestStatus;
  newStatus: RequestStatus;
  action: string;
  actorId: string;
  actorDisplayName: string;
  actorEmail: string;
  comment?: string | null;
  rejectionReason?: string | null;
  createdAt: string;
}

export type AllocationStatus = "PENDING" | "CONFIRMED" | "RELEASED" | "CANCELLED" | "COMPLETED";

export interface AllocationEmployee {
  id: string;
  employeeNumber: string;
  firstName: string;
  lastName: string;
  title?: string | null;
  workMode?: WorkMode;
  shift?: Shift | null;
  location?: string | null;
}

export interface Allocation {
  id: string;
  employeeId: string;
  resourceRequestId?: string | null;
  allocationPercentage: number;
  startDate: string;
  endDate?: string | null;
  notes?: string | null;
  status: AllocationStatus;
  createdAt: string;
  updatedAt: string;
  employee?: AllocationEmployee;
  resourceRequest?: {
    id: string;
    title: string;
    project?: { id: string; name: string; customer?: string | null };
  } | null;
}

export interface AllocationHistoryEntry {
  id: string;
  allocationId: string;
  employeeId: string;
  resourceRequestId?: string | null;
  previousPercentage?: number | null;
  newPercentage?: number | null;
  previousStartDate?: string | null;
  newStartDate?: string | null;
  previousEndDate?: string | null;
  newEndDate?: string | null;
  previousStatus?: AllocationStatus | null;
  newStatus: AllocationStatus;
  reason?: string | null;
  actorId: string;
  actor?: { id: string; displayName: string };
  createdAt: string;
}

export interface AllocationMatchCriterion {
  key: string;
  label: string;
  weight: number;
  score: number;
  eligible: boolean;
  available: boolean;
  explanation: string;
}

export interface AllocationCandidate {
  employee: AllocationEmployee & { availabilityPercentage: number };
  score: number;
  eligible: boolean;
  capacityAvailable: number;
  criteria: AllocationMatchCriterion[];
  matchedSkills: Array<{
    skillId: string;
    skillName: string;
    requiredProficiency: number;
    actualProficiency: number;
    yearsOfExperience: number | null;
  }>;
  missingSkills: Array<{ skillId: string; skillName: string; requiredProficiency: number }>;
}

export interface AllocationListResponse {
  data: Allocation[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface CreateAllocationPayload {
  employeeId: string;
  projectId: string;
  resourceRequestId: string;
  allocationPercentage: number;
  startDate: string;
  endDate: string;
  notes?: string;
}

export interface UpdateAllocationPayload {
  allocationPercentage?: number;
  startDate?: string;
  endDate?: string;
  notes?: string;
  reason?: string;
}

export interface DashboardRange {
  from: string;
  to: string;
}

export interface WorkforceDashboardResponse {
  period: DashboardRange;
  workforce: {
    totalEmployees: number;
    eligibleCapacity: number;
    allocatedCapacity: number;
    availableCapacity: number;
    rawAllocatedCapacity: number;
    utilizationPercentage: number;
    availableEmployees: number;
    partiallyAllocatedEmployees: number;
    fullyAllocatedEmployees: number;
  };
  utilizationTrend: Array<{ name: string; utilization: number }>;
  allocationDistribution: Array<{
    projectId: string;
    projectName: string;
    projectCode?: string | null;
    customer?: string | null;
    employeeCount: number;
    allocationPercentage: number;
  }>;
  upcomingAvailability: Array<{
    employeeId: string;
    employeeName: string;
    title?: string | null;
    availableFrom: string;
    availableCapacity: number;
  }>;
  conflicts: Array<{
    employeeId: string;
    employeeName: string;
    title?: string | null;
    allocatedPercentage: number;
    from: string;
    to?: string | null;
  }>;
  requests: {
    total: number;
    pendingApprovals: {
      total: number;
      averageAgeDays: number;
      items: Array<{
        requestId: string;
        title: string;
        projectName: string;
        priority: number;
        submittedAt?: string | null;
        ageDays?: number | null;
      }>;
    };
    byStatus: Array<{ status: string; count: number }>;
    byPriority: Array<{ status: string; count: number }>;
    fulfillmentRisk: {
      total: number;
      overdue: number;
      items: Array<{
        requestId: string;
        title: string;
        projectName: string;
        status: string;
        priority: number;
        expectedFulfillmentDate: string;
        overdue: boolean;
      }>;
    };
  };
  upcomingAllocationEnds: Array<{
    allocationId: string;
    employeeId: string;
    employeeName: string;
    projectName: string;
    endDate: string;
    allocationPercentage: number;
  }>;
  assumptions: string[];
}

export interface EmployeeDashboardResponse {
  period: DashboardRange;
  profile: {
    completionPercentage: number;
    completedItems: number;
    totalItems: number;
    missingInformation: string[];
    missingSkills: string[];
    skills: Array<{
      id: string;
      name: string;
      proficiencyLevel: number;
      yearsOfExperience?: number | null;
    }>;
  };
  allocations: {
    current: Array<{
      id: string;
      resourceRequestId?: string | null;
      title: string;
      projectId?: string | null;
      projectName: string;
      customer?: string | null;
      allocationPercentage: number;
      startDate: string;
      endDate?: string | null;
      status: AllocationStatus;
    }>;
    future: Array<{
      id: string;
      resourceRequestId?: string | null;
      title: string;
      projectId?: string | null;
      projectName: string;
      customer?: string | null;
      allocationPercentage: number;
      startDate: string;
      endDate?: string | null;
      status: AllocationStatus;
    }>;
    availableCapacity: number;
    currentAllocatedPercentage: number;
    capacityConflict: boolean;
  };
  certificationAlerts: Array<{
    id: string;
    name: string;
    expiryDate: string;
    status: string;
    expired: boolean;
  }>;
  opportunities: {
    authorized: boolean;
    items: Array<{
      id: string;
      title: string;
      projectName: string;
      dateRangeStart: string;
      dateRangeEnd: string;
      allocationPercentage: number;
    }>;
  };
  assumptions: string[];
}

// -----------------------------------------------------------------------------
// Resource request API
// -----------------------------------------------------------------------------

export const resourceRequestApi = {
  listResourceRequests: (params: ResourceRequestListParams) =>
    apiClient.get<ResourceRequestListResponse>(
      "/resource-requests",
      { params }
    ),

  getResourceRequest: (id: string) =>
    apiClient.get<ResourceRequest>(`/resource-requests/${id}`),

  createResourceRequest: (data: ResourceRequestFormData) =>
    apiClient.post<ResourceRequest>("/resource-requests", data),

  updateResourceRequest: (
    id: string,
    data: UpdateResourceRequestPayload
  ) =>
    apiClient.put<ResourceRequest>(
      `/resource-requests/${id}`,
      data
    ),

  addMandatorySkill: (
    requestId: string,
    skillId: string,
    minimumProficiency: number
  ) =>
    apiClient.post(
      `/resource-requests/${requestId}/skills`,
      {
        skillId,
        mandatory: true,
        minimumProficiency,
      }
    ),

  addRequestSkill: (
    requestId: string,
    skillId: string,
    mandatory: boolean,
    minimumProficiency: number
  ) =>
    apiClient.post(
      `/resource-requests/${requestId}/skills`,
      {
        skillId,
        mandatory,
        minimumProficiency,
      }
    ),

  updateRequestSkill: (
    requestId: string,
    skillId: string,
    minimumProficiency: number,
    mandatory?: boolean
  ) =>
    apiClient.put(
      `/resource-requests/${requestId}/skills/${skillId}`,
      {
        minimumProficiency,
        ...(mandatory !== undefined && { mandatory }),
      }
    ),

  removeRequestSkill: (
    requestId: string,
    skillId: string,
    mandatory: boolean
  ) =>
    apiClient.delete(
      `/resource-requests/${requestId}/skills/${skillId}`,
      {
        data: { skillId, mandatory },
      }
    ),

  getApprovalHistory: (requestId: string) =>
    apiClient.get<ApprovalHistoryEntry[]>(`/resource-requests/${requestId}/approvals`),

  updateStatus: (requestId: string, payload: UpdateRequestStatusPayload) =>
    apiClient.patch<ResourceRequest>(
      `/resource-requests/${requestId}/status`,
      payload
    ),

  listShortlist: (requestId: string) =>
    apiClient.get<ResourceRequestShortlistEntry[]>(
      `/resource-requests/${requestId}/shortlist`
    ),

  addShortlistCandidate: (
    requestId: string,
    payload: { employeeId: string; notes?: string }
  ) =>
    apiClient.post<ResourceRequestShortlistEntry>(
      `/resource-requests/${requestId}/shortlist`,
      payload
    ),

  updateShortlistNotes: (
    requestId: string,
    employeeId: string,
    notes?: string
  ) =>
    apiClient.patch<ResourceRequestShortlistEntry>(
      `/resource-requests/${requestId}/shortlist/${employeeId}`,
      { notes }
    ),

  removeShortlistCandidate: (requestId: string, employeeId: string) =>
    apiClient.delete<{ success: boolean }>(
      `/resource-requests/${requestId}/shortlist/${employeeId}`
    ),
};

export interface ProjectReference {
  id: string;
  name: string;
  /** Backend returns the project id when the persisted code is empty. */
  code: string;
  /** Backend returns "Internal" when the persisted customer is empty. */
  customer: string;
  /** Backend returns "No description provided." when the persisted value is empty. */
  description: string;
  status: string;
  startDate?: string | null;
  endDate?: string | null;
  resourceRequestCount?: number;
}

export type ProjectStatus =
  | "ACTIVE"
  | "PLANNING"
  | "ON_HOLD"
  | "COMPLETED"
  | "CANCELLED";

export interface ProjectFormData {
  name: string;
  code?: string | null;
  customer?: string | null;
  description?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  status?: ProjectStatus;
}

export const projectApi = {
  list: (status?: string) =>
    apiClient.get<{ data: ProjectReference[]; total: number }>("/projects", {
      params: status ? { status } : undefined,
    }),

  get: (id: string) =>
    apiClient.get<ProjectReference>(`/projects/${encodeURIComponent(id)}`),

  create: (data: ProjectFormData) =>
    apiClient.post<ProjectReference>("/projects", data),

  update: (id: string, data: Partial<ProjectFormData>) =>
    apiClient.put<ProjectReference>(
      `/projects/${encodeURIComponent(id)}`,
      data,
    ),
};

export const skillApi = {
  list: (category?: string) =>
    apiClient.get<{ data: SkillCatalogEntry[]; total: number }>("/skills", {
      params: category ? { category } : undefined,
    }),
  create: (data: {
    name: string;
    description?: string;
    category?: string;
    levelScale?: string;
  }) => apiClient.post<SkillCatalogEntry>("/skills", data),
  update: (
    id: string,
    data: Partial<{
      name: string;
      description: string;
      category: string;
      levelScale: string;
    }>,
  ) => apiClient.put<SkillCatalogEntry>(`/skills/${encodeURIComponent(id)}`, data),
};

export const userApi = {
  list: () =>
    apiClient.get<{ data: ManagedUser[]; total: number }>("/users"),
  listRoles: () =>
    apiClient.get<{
      roles: UserRoleDefinition[];
      permissions: PermissionDefinition[];
    }>("/users/roles"),
  assignRoles: (userId: string, roleIds: string[]) =>
    apiClient.put<ManagedUser>(`/users/${encodeURIComponent(userId)}/roles`, {
      roleIds,
    }),
  updateRolePermissions: (roleId: string, permissionIds: string[]) =>
    apiClient.put<{
      roles: UserRoleDefinition[];
      permissions: PermissionDefinition[];
    }>(`/users/roles/${encodeURIComponent(roleId)}/permissions`, {
      permissionIds,
    }),
  activate: (userId: string) =>
    apiClient.post<ManagedUser>(
      `/users/${encodeURIComponent(userId)}/activate`,
    ),
  deactivate: (userId: string) =>
    apiClient.post<ManagedUser>(
      `/users/${encodeURIComponent(userId)}/deactivate`,
    ),
};

export const allocationApi = {
  list: (params?: Record<string, string | number | undefined>) =>
    apiClient.get<AllocationListResponse>("/allocations", { params }),
  get: (id: string) => apiClient.get<Allocation & { history: AllocationHistoryEntry[]; auditLogs: unknown[] }>(`/allocations/${id}`),
  matches: (resourceRequestId: string) =>
    apiClient.get<{ resourceRequestId: string; candidates: AllocationCandidate[] }>(
      `/allocations/matches/${resourceRequestId}`,
    ),
  create: (payload: CreateAllocationPayload) => apiClient.post<Allocation>("/allocations", payload),
  update: (id: string, payload: UpdateAllocationPayload) =>
    apiClient.put<Allocation>(`/allocations/${id}`, payload),
  updateStatus: (id: string, status: AllocationStatus, reason?: string) =>
    apiClient.patch<Allocation>(`/allocations/${id}/status`, { status, reason }),
  cancel: (id: string) => apiClient.delete<Allocation>(`/allocations/${id}`),
};

export const analyticsApi = {
  getWorkforceDashboard: (params: DashboardRange) =>
    apiClient.get<WorkforceDashboardResponse>("/analytics/workforce", { params }),
  getEmployeeDashboard: (params: DashboardRange) =>
    apiClient.get<EmployeeDashboardResponse>("/analytics/employee", { params }),
};

// -----------------------------------------------------------------------------
// Audit types and API (Section 5.6)
// -----------------------------------------------------------------------------

export interface AuditEvent {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  actorId?: string | null;
  actorDisplayName?: string | null;
  timestamp: string;
  correlationId?: string | null;
  ipAddress?: string | null;
  justification?: string | null;
  before: unknown;
  after: unknown;
  metadata?: Record<string, unknown> | null;
}

export interface AuditListParams {
  page?: number;
  limit?: number;
  entityType?: string;
  entityId?: string;
  action?: string;
  actorId?: string;
  correlationId?: string;
  from?: string;
  to?: string;
}

export interface AuditListResponse {
  data: AuditEvent[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export const auditApi = {
  list: (params: AuditListParams) =>
    apiClient.get<AuditListResponse>("/audit-logs", { params }),
  get: (id: string) => apiClient.get<AuditEvent>(`/audit-logs/${id}`),
};

export interface InAppNotification {
  id: string;
  type: string;
  title: string;
  message: string;
  resourceRequestId: string | null;
  approvalHistoryId: string | null;
  allocationHistoryId: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationListResponse {
  data: InAppNotification[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export const notificationApi = {
  list: (page = 1, limit = 20) =>
    apiClient.get<NotificationListResponse>("/notifications", {
      params: { page, limit },
    }),
  unreadCount: () =>
    apiClient.get<{ count: number }>("/notifications/unread-count"),
  markRead: (id: string) =>
    apiClient.patch<{ id: string; readAt: string | null }>(
      `/notifications/${encodeURIComponent(id)}/read`,
    ),
  markAllRead: () =>
    apiClient.patch<{ updated: number }>("/notifications/read-all"),
};

export const BULK_IMPORT_MAX_FILE_BYTES = 2 * 1024 * 1024;

export interface BulkRowMessage {
  row?: number;
  field?: string;
  message: string;
}

export interface BulkRowValidationResult {
  row: number;
  employeeNumber: string;
  valid: boolean;
  errors: BulkRowMessage[];
  warnings: BulkRowMessage[];
}

export interface BulkImportEmployeeGroup {
  employeeNumber: string;
  rows: number[];
  profile: {
    employeeNumber: string;
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    title?: string;
    workMode: string;
    shift?: string;
    location?: string;
    availabilityPercentage: number;
    hireDate: string;
  };
  skills: Array<{
    row: number;
    name: string;
    proficiencyLevel: number;
    yearsOfExperience?: number;
    primarySkill: boolean;
  }>;
  certifications: Array<{
    row: number;
    name: string;
    issuingOrganization?: string;
    issueDate: string;
    expiryDate: string;
    level: string;
  }>;
}

export interface BulkValidationResult {
  fileName: string;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  employeeCount: number;
  results: BulkRowValidationResult[];
  groups: BulkImportEmployeeGroup[];
}

export type BulkProcessedRowStatus =
  | "PROCESSED"
  | "VALIDATION_FAILED"
  | "PROCESSING_FAILED"
  | "SKIPPED_EXISTING_DATA";

export interface BulkProcessedRowResult {
  row: number;
  employeeNumber: string;
  status: BulkProcessedRowStatus;
  employeeId?: string;
  errors: Array<{ field?: string; message: string }>;
  warnings: Array<{ field?: string; message: string }>;
}

export interface BulkImportReport {
  fileName: string;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  processedRows: number;
  failedProcessingRows: number;
  employeesCreated: number;
  employeesExtended: number;
  skillsAdded: number;
  certificationsAdded: number;
  rows: BulkProcessedRowResult[];
}

const bulkImportFormData = (file: File, allowExisting: boolean) => {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("allowExisting", allowExisting ? "true" : "false");
  return formData;
};

export const bulkImportApi = {
  preview: (file: File, allowExisting: boolean) =>
    apiClient.post<BulkValidationResult>(
      "/employees/bulk-import/preview",
      bulkImportFormData(file, allowExisting),
      { headers: { "Content-Type": "multipart/form-data" } },
    ),
  process: (file: File, allowExisting: boolean) =>
    apiClient.post<BulkImportReport>(
      "/employees/bulk-import/process",
      bulkImportFormData(file, allowExisting),
      { headers: { "Content-Type": "multipart/form-data" } },
    ),
  processCsvReport: (file: File, allowExisting: boolean) =>
    apiClient.post<Blob>(
      "/employees/bulk-import/process",
      bulkImportFormData(file, allowExisting),
      {
        params: { reportFormat: "csv" },
        responseType: "blob",
        headers: { "Content-Type": "multipart/form-data" },
      },
    ),
  downloadTemplate: () =>
    apiClient.get<Blob>("/employees/bulk-import/template", {
      responseType: "blob",
    }),
};
