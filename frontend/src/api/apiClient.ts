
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

export type InterviewStatus =
  | "NOT_REQUIRED"
  | "PENDING"
  | "SCHEDULED"
  | "PASSED"
  | "FAILED";

export type ResourceRequestCreateStatus = "DRAFT" | "SUBMITTED";

export type CertificationReimbursementStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "APPROVED"
  | "REJECTED"
  | "PAID"
  | "CANCELLED";

export interface CertificationReimbursement {
  id: string;
  employeeId: string;
  certificationName: string;
  certificationProvider: string;
  certificationDate: string;
  requestedAmount: number;
  currency: string;
  justification: string;
  status: CertificationReimbursementStatus;
  reviewerId?: string | null;
  reviewRemarks?: string | null;
  submittedDate?: string | null;
  reviewedDate?: string | null;
  createdAt: string;
  updatedAt: string;
  employee: {
    id: string;
    employeeNumber: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  reviewer?: {
    id: string;
    displayName: string;
    email: string;
  } | null;
}

export interface CertificationReimbursementListResponse {
  data: CertificationReimbursement[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface CertificationReimbursementFormData {
  certificationName: string;
  certificationProvider: string;
  certificationDate: string;
  requestedAmount: number;
  currency: string;
  justification: string;
}

export type SkillGapSeverity = "LOW" | "MEDIUM" | "HIGH";

export type LearningRecommendationStatus =
  | "RECOMMENDED"
  | "ACCEPTED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "DISMISSED";

export interface SkillGapSource {
  resourceRequestId: string;
  resourceRequestTitle: string;
  projectName: string;
  mandatory: boolean;
  minimumProficiency: number;
  requiredDomain?: string | null;
}

export interface SkillGap {
  employeeId: string;
  skillId: string;
  skillName: string;
  skillCategory: string;
  currentProficiency: number;
  targetProficiency: number;
  proficiencyGap: number;
  severity: SkillGapSeverity;
  suggestedPriority: number;
  explanation: string;
  careerInterestAligned: boolean;
  domainExperienceRelevant: boolean;
  sources: SkillGapSource[];
}

export interface SkillGapAnalysis {
  employeeId: string;
  employeeName: string;
  gaps: SkillGap[];
  summary: {
    high: number;
    medium: number;
    low: number;
    total: number;
  };
}

export interface LearningRecommendation {
  id: string;
  employeeId: string;
  skillId: string;
  currentProficiency: number;
  targetProficiency: number;
  recommendedActivity: string;
  provider: string;
  resourceUrl?: string | null;
  estimatedHours: number;
  priority: number;
  progressPercentage: number;
  status: LearningRecommendationStatus;
  targetCompletionDate?: string | null;
  gapSeverity: SkillGapSeverity;
  gapExplanation: string;
  sourceResourceRequestId?: string | null;
  assignedById: string;
  createdAt: string;
  updatedAt: string;
  employee: {
    id: string;
    employeeNumber: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  skill: {
    id: string;
    name: string;
    category: string;
  };
  assignedBy: {
    id: string;
    displayName: string;
    email: string;
  };
  sourceResourceRequest?: {
    id: string;
    title: string;
    project: { id: string; name: string };
  } | null;
}

export interface LearningRecommendationListResponse {
  data: LearningRecommendation[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface CreateLearningRecommendationData {
  employeeId: string;
  skillId: string;
  currentProficiency: number;
  targetProficiency: number;
  recommendedActivity: string;
  provider: string;
  resourceUrl?: string;
  estimatedHours: number;
  priority: number;
  targetCompletionDate?: string;
  gapSeverity: SkillGapSeverity;
  gapExplanation: string;
  sourceResourceRequestId?: string;
}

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
  domainExperiences?: EmployeeDomainExperience[];
  preference?: EmployeePreference | null;
}

export interface EmployeeDomainExperience {
  id: string;
  employeeId: string;
  domain: string;
  yearsOfExperience: number;
  evidenceProjectReference?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EmployeePreference {
  id: string;
  employeeId: string;
  preferredLocations: string[];
  preferredWorkModes: WorkMode[];
  preferredDomains: string[];
  preferredRoles: string[];
}

export interface CreateDomainExperienceDto {
  domain: string;
  yearsOfExperience: number;
  evidenceProjectReference?: string;
}

export interface UpdateEmployeePreferenceDto {
  preferredLocations?: string[];
  preferredWorkModes?: WorkMode[];
  preferredDomains?: string[];
  preferredRoles?: string[];
}

export type EmployeeDocumentType = "RESUME";

export interface EmployeeDocument {
  id: string;
  employeeId: string;
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  documentType: EmployeeDocumentType;
  uploadedAt: string;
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
  addMyDomainExperience: (data: CreateDomainExperienceDto) =>
    apiClient.post<EmployeeDomainExperience>("/employees/me/domain-experience", data),
  updateMyDomainExperience: (experienceId: string, data: Partial<CreateDomainExperienceDto>) =>
    apiClient.put<EmployeeDomainExperience>(`/employees/me/domain-experience/${experienceId}`, data),
  removeMyDomainExperience: (experienceId: string) =>
    apiClient.delete(`/employees/me/domain-experience/${experienceId}`),
  updateMyPreference: (data: UpdateEmployeePreferenceDto) =>
    apiClient.put<EmployeePreference>("/employees/me/preferences", data),
  listMyDocuments: () =>
    apiClient.get<EmployeeDocument[]>("/employees/me/documents"),
  listEmployeeDocuments: (employeeId: string) =>
    apiClient.get<EmployeeDocument[]>(`/employees/${employeeId}/documents`),
  uploadMyDocument: (
    file: File,
    onUploadProgress?: (percent: number) => void,
  ) => {
    const form = new FormData();
    form.append("file", file);
    return apiClient.post<EmployeeDocument>("/employees/me/documents", form, {
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress: (event) => {
        if (onUploadProgress && event.total) {
          onUploadProgress(Math.round((event.loaded / event.total) * 100));
        }
      },
    });
  },
  uploadEmployeeDocument: (
    employeeId: string,
    file: File,
    onUploadProgress?: (percent: number) => void,
  ) => {
    const form = new FormData();
    form.append("file", file);
    return apiClient.post<EmployeeDocument>(
      `/employees/${employeeId}/documents`,
      form,
      {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (event) => {
          if (onUploadProgress && event.total) {
            onUploadProgress(Math.round((event.loaded / event.total) * 100));
          }
        },
      },
    );
  },
  replaceMyDocument: (
    documentId: string,
    file: File,
    onUploadProgress?: (percent: number) => void,
  ) => {
    const form = new FormData();
    form.append("file", file);
    return apiClient.put<EmployeeDocument>(
      `/employees/me/documents/${documentId}`,
      form,
      {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (event) => {
          if (onUploadProgress && event.total) {
            onUploadProgress(Math.round((event.loaded / event.total) * 100));
          }
        },
      },
    );
  },
  replaceEmployeeDocument: (
    employeeId: string,
    documentId: string,
    file: File,
    onUploadProgress?: (percent: number) => void,
  ) => {
    const form = new FormData();
    form.append("file", file);
    return apiClient.put<EmployeeDocument>(
      `/employees/${employeeId}/documents/${documentId}`,
      form,
      {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (event) => {
          if (onUploadProgress && event.total) {
            onUploadProgress(Math.round((event.loaded / event.total) * 100));
          }
        },
      },
    );
  },
  downloadMyDocument: (documentId: string) =>
    apiClient.get<Blob>(`/employees/me/documents/${documentId}/download`, {
      responseType: "blob",
    }),
  downloadEmployeeDocument: (employeeId: string, documentId: string) =>
    apiClient.get<Blob>(
      `/employees/${employeeId}/documents/${documentId}/download`,
      { responseType: "blob" },
    ),
  deleteMyDocument: (documentId: string) =>
    apiClient.delete(`/employees/me/documents/${documentId}`),
  deleteEmployeeDocument: (employeeId: string, documentId: string) =>
    apiClient.delete(`/employees/${employeeId}/documents/${documentId}`),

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
  addEmployeeDomainExperience: (employeeId: string, data: CreateDomainExperienceDto) =>
    apiClient.post<EmployeeDomainExperience>(`/employees/${employeeId}/domain-experience`, data),
  updateEmployeeDomainExperience: (
    employeeId: string,
    experienceId: string,
    data: Partial<CreateDomainExperienceDto>,
  ) => apiClient.put<EmployeeDomainExperience>(
    `/employees/${employeeId}/domain-experience/${experienceId}`,
    data,
  ),
  removeEmployeeDomainExperience: (employeeId: string, experienceId: string) =>
    apiClient.delete(`/employees/${employeeId}/domain-experience/${experienceId}`),
  updateEmployeePreference: (employeeId: string, data: UpdateEmployeePreferenceDto) =>
    apiClient.put<EmployeePreference>(`/employees/${employeeId}/preferences`, data),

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
  interviewRequired?: boolean;
  interviewStatus?: InterviewStatus;
  interviewScheduledAt?: string | null;
  interviewOutcome?: string | null;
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
  requiredDomain?: string | null;
  preferredDomains?: string[];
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
  requiredDomain?: string;
  preferredDomains?: string[];
  interviewRequired?: boolean;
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
  requiredDomain?: string;
  preferredDomains?: string[];
  workMode?: WorkMode;
  shift?: Shift;
  location?: string;
  priority?: number;
  billingStatus?: string;
  businessJustification?: string;
  expectedFulfillmentDate?: string;
  interviewRequired?: boolean;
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

export interface UpdateResourceRequestInterviewPayload {
  status: InterviewStatus;
  scheduledAt?: string;
  outcome?: string;
}

export interface ResourceRequestExpirySweepResult {
  expiredCount: number;
  expiredRequestIds: string[];
  graceDays: number;
  cutoff: string;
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
  hireDate?: string;
  employmentDateEligible?: boolean;
  alreadyAllocated?: boolean;
  existingAllocationIds?: string[];
}

export interface AutoAllocationCandidate extends AllocationCandidate {
  rank: number;
  recommended: boolean;
  allocationPercentage: number;
}

export interface AutoAllocationRecommendation {
  resourceRequestId: string;
  requestedHeadcount: number;
  remainingPositions: number;
  activeAllocationCount: number;
  eligibleCandidateCount: number;
  unfilledEligiblePositions: number;
  message: string;
  candidates: AutoAllocationCandidate[];
}

export interface AutoAllocationSelection {
  employeeId: string;
  allocationPercentage?: number;
  notes?: string;
}

export interface ConfirmAutoAllocationPayload {
  selectedCandidates: AutoAllocationSelection[];
  notes?: string;
}

export interface AutoAllocationResult {
  decisionId: string;
  resourceRequestId: string;
  createdAllocationCount: number;
  unfilledPositions: number;
  allocations: Allocation[];
  requestStatus: string;
  message: string;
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

  updateInterview: (
    requestId: string,
    payload: UpdateResourceRequestInterviewPayload,
  ) =>
    apiClient.patch<ResourceRequest>(
      `/resource-requests/${requestId}/interview`,
      payload,
    ),

  expireOverdueRequests: () =>
    apiClient.post<ResourceRequestExpirySweepResult>(
      "/resource-requests/expire-overdue",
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
  autoRecommendations: (resourceRequestId: string) =>
    apiClient.post<AutoAllocationRecommendation>(
      `/allocations/auto-recommendations/${resourceRequestId}`,
    ),
  confirmAutoAllocation: (
    resourceRequestId: string,
    payload: ConfirmAutoAllocationPayload,
  ) =>
    apiClient.post<AutoAllocationResult>(
      `/allocations/auto-recommendations/${resourceRequestId}/confirm`,
      payload,
    ),
  autoAllocationDecisions: (resourceRequestId: string) =>
    apiClient.get<unknown[]>(
      `/allocations/auto-recommendations/${resourceRequestId}/decisions`,
    ),
};

export const certificationReimbursementApi = {
  listMine: (status?: CertificationReimbursementStatus) =>
    apiClient.get<CertificationReimbursementListResponse>(
      "/certification-reimbursements/my",
      { params: status ? { status } : undefined },
    ),
  listForReview: (status?: CertificationReimbursementStatus) =>
    apiClient.get<CertificationReimbursementListResponse>(
      "/certification-reimbursements",
      { params: status ? { status } : undefined },
    ),
  get: (id: string) =>
    apiClient.get<CertificationReimbursement>(
      `/certification-reimbursements/${encodeURIComponent(id)}`,
    ),
  create: (data: CertificationReimbursementFormData) =>
    apiClient.post<CertificationReimbursement>(
      "/certification-reimbursements",
      data,
    ),
  update: (
    id: string,
    data: Partial<CertificationReimbursementFormData>,
  ) =>
    apiClient.put<CertificationReimbursement>(
      `/certification-reimbursements/${encodeURIComponent(id)}`,
      data,
    ),
  submit: (id: string) =>
    apiClient.post<CertificationReimbursement>(
      `/certification-reimbursements/${encodeURIComponent(id)}/submit`,
    ),
  cancel: (id: string) =>
    apiClient.post<CertificationReimbursement>(
      `/certification-reimbursements/${encodeURIComponent(id)}/cancel`,
    ),
  approve: (id: string, reviewRemarks?: string) =>
    apiClient.post<CertificationReimbursement>(
      `/certification-reimbursements/${encodeURIComponent(id)}/approve`,
      { reviewRemarks },
    ),
  reject: (id: string, reviewRemarks: string) =>
    apiClient.post<CertificationReimbursement>(
      `/certification-reimbursements/${encodeURIComponent(id)}/reject`,
      { reviewRemarks },
    ),
  markPaid: (id: string) =>
    apiClient.post<CertificationReimbursement>(
      `/certification-reimbursements/${encodeURIComponent(id)}/mark-paid`,
    ),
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
  certificationReimbursementId: string | null;
  learningRecommendationId: string | null;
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

export const learningApi = {
  analyzeSkillGaps: (
    employeeId: string,
    resourceRequestId?: string,
  ) =>
    apiClient.get<SkillGapAnalysis>(
      `/learning/skill-gaps/${encodeURIComponent(employeeId)}`,
      { params: resourceRequestId ? { resourceRequestId } : undefined },
    ),
  listRecommendations: (params?: {
    employeeId?: string;
    skillId?: string;
    status?: LearningRecommendationStatus;
    severity?: SkillGapSeverity;
    resourceRequestId?: string;
  }) =>
    apiClient.get<LearningRecommendationListResponse>(
      "/learning/recommendations",
      { params },
    ),
  listMyRecommendations: (status?: LearningRecommendationStatus) =>
    apiClient.get<{ data: LearningRecommendation[] }>(
      "/learning/recommendations/my",
      { params: status ? { status } : undefined },
    ),
  createRecommendation: (data: CreateLearningRecommendationData) =>
    apiClient.post<LearningRecommendation>(
      "/learning/recommendations",
      data,
    ),
  updateRecommendationStatus: (
    id: string,
    status: LearningRecommendationStatus,
    progressPercentage?: number,
  ) =>
    apiClient.patch<LearningRecommendation>(
      `/learning/recommendations/${encodeURIComponent(id)}/status`,
      { status, progressPercentage },
    ),
};
