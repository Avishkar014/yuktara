
import axios, { type AxiosInstance } from "axios";

// -----------------------------------------------------------------------------
// Shared API client
// -----------------------------------------------------------------------------

export const apiClient: AxiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api",
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use(
  (config) => config,
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      console.error("Unauthorized API request");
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

  addEmployeeSkill: (
    employeeId: string,
    skillId: string,
    proficiencyLevel: number,
    yearsOfExperience?: number,
    primarySkill?: boolean
  ) =>
    apiClient.post(`/employees/${employeeId}/skills`, {
      skillId,
      proficiencyLevel,
      yearsOfExperience,
      primarySkill,
    } satisfies AddSkillDto),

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
}

export interface ResourceRequest {
  id: string;
  projectId: string;
  title: string;
  description?: string;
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
  status: RequestStatus;
  createdAt: string;
  project?: {
    id: string;
    name: string;
    customer?: string;
  };
  mandatorySkills: ResourceRequestSkill[];
  preferredSkills: ResourceRequestSkill[];
}

export interface ResourceRequestFormData {
  title: string;
  description?: string;
  projectId?: string;
  headcount: number;
  allocationPercentage?: number;
  dateRangeStart?: string;
  dateRangeEnd?: string;
  workMode?: WorkMode;
  shift?: Shift;
  location?: string;
  priority?: number;
  billingStatus?: string;
  businessJustification?: string;
  expectedFulfillmentDate?: string;
  status?: RequestStatus;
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
  search?: string;
  status?: string;
  projectId?: string;
  workMode?: string;
  shift?: string;
  priority?: number;
  billingStatus?: string;
}

export interface ResourceRequestListResponse {
  data: ResourceRequest[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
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
    data: Partial<ResourceRequestFormData>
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

  updateRequestSkill: (
    requestId: string,
    skillId: string,
    minimumProficiency: number
  ) =>
    apiClient.put(
      `/resource-requests/${requestId}/skills/${skillId}`,
      { minimumProficiency }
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

  updateStatus: (requestId: string, status: RequestStatus) =>
    apiClient.patch(
      `/resource-requests/${requestId}/status`,
      { status }
    ),
};
