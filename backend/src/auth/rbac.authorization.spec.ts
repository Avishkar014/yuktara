import 'reflect-metadata';
import { jest } from '@jest/globals';
import { ForbiddenException, INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { AuthenticatedUser } from './auth.types';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { PermissionsGuard } from './permissions.guard';
import { UsersController } from '../users/users.controller';
import { UsersService } from '../users/users.service';
import { ProjectsController } from '../projects/projects.controller';
import { ProjectsService } from '../projects/projects.service';
import { ResourceRequestController } from '../resource-request/resource-request.controller';
import { ResourceRequestService } from '../resource-request/resource-request.service';
import { AllocationController } from '../allocations/allocation.controller';
import { AllocationService } from '../allocations/allocation.service';
import { MatchingService } from '../allocations/matching.service';
import { AutoAllocationService } from '../allocations/auto-allocation.service';
import { EmployeesController } from '../employees/employees.controller';
import { EmployeesService } from '../employees/employees.service';
import { EmployeeMatchingDataController } from '../employees/employee-matching-data.controller';
import { EmployeeMatchingDataService } from '../employees/employee-matching-data.service';
import { BulkImportService } from '../employees/bulk-import/bulk-import.service';
import { SkillsController } from '../skills/skills.controller';
import { SkillsService } from '../skills/skills.service';
import { AnalyticsController } from '../analytics/analytics.controller';
import { AnalyticsService } from '../analytics/analytics.service';
import { AuditController } from '../audit/audit.controller';
import { AuditService } from '../audit/audit.service';
import { ResourceRequestShortlistController } from '../allocations/resource-request-shortlist.controller';
import { ResourceRequestShortlistService } from '../allocations/resource-request-shortlist.service';
import { CertificationReimbursementController } from '../certification-reimbursements/certification-reimbursement.controller';
import { CertificationReimbursementService } from '../certification-reimbursements/certification-reimbursement.service';
import { EmployeeDocumentController } from '../employee-documents/employee-document.controller';
import { EmployeeDocumentService } from '../employee-documents/employee-document.service';
import { LearningController } from '../learning/learning.controller';
import { LearningService } from '../learning/learning.service';
import { SkillGapService } from '../learning/skill-gap.service';

const rolePermissions: Record<string, string[]> = {
  ADMIN: [
    'employees.read.all',
    'employees.read.own',
    'employees.update.own',
    'employees.manage',
    'skills.read',
    'skills.manage',
    'requests.read',
    'requests.manage',
    'requests.approve',
    'allocations.read',
    'allocations.initiate',
    'allocations.manage',
    'projects.read',
    'projects.manage',
    'analytics.read',
    'audit.read',
    'users.manage',
    'reimbursements.create',
    'reimbursements.read',
    'reimbursements.review',
    'reimbursements.mark-paid',
    'learning.recommendations.read',
    'learning.recommendations.manage',
    'learning.recommendations.update-own',
  ],
  PROJECT_MANAGER: [
    'employees.read.all',
    'skills.read',
    'requests.read',
    'requests.manage',
    'allocations.read',
    'allocations.initiate',
    'projects.read',
    'projects.manage',
  ],
  RESOURCE_MANAGER: [
    'employees.read.all',
    'employees.manage',
    'skills.read',
    'requests.read',
    'requests.approve',
    'allocations.read',
    'allocations.initiate',
    'allocations.manage',
    'projects.read',
    'projects.manage',
    'analytics.read',
  ],
  LEARNING_AND_DEVELOPMENT: [
    'employees.read.all',
    'skills.read',
    'skills.manage',
    'reimbursements.read',
    'reimbursements.review',
    'reimbursements.mark-paid',
    'learning.recommendations.read',
    'learning.recommendations.manage',
  ],
  EMPLOYEE: [
    'employees.read.own',
    'employees.update.own',
    'skills.read',
    'requests.read',
    'allocations.read',
    'reimbursements.create',
    'reimbursements.read',
    'learning.recommendations.update-own',
  ],
};

const principals = Object.fromEntries(
  Object.entries(rolePermissions).map(([role, permissions]) => [
    role,
    {
      id: `${role.toLowerCase()}-user`,
      email: `${role.toLowerCase()}@example.test`,
      displayName: role,
      employeeId:
        role === 'EMPLOYEE' || role === 'LEARNING_AND_DEVELOPMENT'
          ? 'employee-1'
          : null,
      roles: [role],
      permissions,
    } satisfies AuthenticatedUser,
  ]),
) as Record<string, AuthenticatedUser>;

const resolves = <T>(value: T) =>
  jest.fn<() => Promise<T>>().mockResolvedValue(value);

describe('RBAC HTTP authorization', () => {
  let app: INestApplication;
  let baseUrl: string;
  let jwtService: JwtService;
  const allocationCreate = resolves({ id: 'allocation-1' });

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET =
      'rbac-authorization-test-secret-at-least-32-characters';

    const moduleRef = await Test.createTestingModule({
      controllers: [
        UsersController,
        ProjectsController,
        ResourceRequestController,
        AllocationController,
        EmployeesController,
        EmployeeMatchingDataController,
        SkillsController,
        AnalyticsController,
        AuditController,
        ResourceRequestShortlistController,
        CertificationReimbursementController,
        EmployeeDocumentController,
        LearningController,
      ],
      providers: [
        JwtService,
        { provide: APP_GUARD, useClass: JwtAuthGuard },
        { provide: APP_GUARD, useClass: PermissionsGuard },
        {
          provide: AuthService,
          useValue: {
            getPrincipal: jest.fn(async (userId: string) => {
              const principal = Object.values(principals).find(
                (candidate) => candidate.id === userId,
              );
              if (!principal) {
                throw new Error('Unknown test principal');
              }
              return principal;
            }),
          },
        },
        {
          provide: UsersService,
          useValue: {
            listUsers: resolves({ data: [], total: 0 }),
            listRolesAndPermissions: resolves({
              roles: [],
              permissions: [],
            }),
          },
        },
        {
          provide: ProjectsService,
          useValue: {
            listProjects: resolves({ data: [] }),
            getProject: resolves({ id: 'project-1' }),
            createProject: resolves({ id: 'project-1' }),
            updateProject: resolves({ id: 'project-1' }),
          },
        },
        {
          provide: ResourceRequestService,
          useValue: {
            createResourceRequest: resolves({ id: 'request-1' }),
            listResourceRequests: resolves({ data: [] }),
            getResourceRequest: resolves({ id: 'request-1' }),
            getApprovalHistory: resolves({ data: [] }),
            updateResourceRequest: resolves({ id: 'request-1' }),
            updateInterview: resolves({ id: 'request-1' }),
            expireOverdueRequests: resolves({
              expiredCount: 0,
              expiredRequestIds: [],
            }),
            addMandatorySkill: resolves({ id: 'skill-1' }),
            updateRequestSkill: resolves({ id: 'skill-1' }),
            removeRequestSkill: resolves({ id: 'skill-1' }),
            updateResourceRequestStatus: jest.fn(
              async (
                _id: string,
                dto: { status: string },
                actor: AuthenticatedUser,
              ) => {
                if (
                  ['APPROVED', 'REJECTED', 'FULFILLED', 'EXPIRED'].includes(
                    dto.status,
                  ) &&
                  !actor.permissions.includes('requests.approve')
                ) {
                  throw new ForbiddenException(
                    `Permission "requests.approve" is required to move a request to ${dto.status}`,
                  );
                }
                return { id: 'request-1' };
              },
            ),
          },
        },
        {
          provide: AllocationService,
          useValue: {
            listAllocations: resolves({ data: [] }),
            getAllocation: resolves({ id: 'allocation-1' }),
            createAllocation: allocationCreate,
            updateAllocation: resolves({ id: 'allocation-1' }),
            updateAllocationStatus: resolves({ id: 'allocation-1' }),
            cancelAllocation: resolves({ id: 'allocation-1' }),
          },
        },
        {
          provide: MatchingService,
          useValue: {
            findCandidates: resolves({ data: [] }),
          },
        },
        {
          provide: AutoAllocationService,
          useValue: {
            generateRecommendations: resolves({
              resourceRequestId: 'request-1',
              candidates: [],
            }),
            confirm: resolves({
              decisionId: 'decision-1',
              createdAllocationCount: 0,
              unfilledPositions: 0,
            }),
            listDecisions: resolves([]),
          },
        },
        {
          provide: EmployeesService,
          useValue: {
            getOwnProfile: resolves({ id: 'employee-1' }),
            updateOwnProfile: resolves({ id: 'employee-1' }),
            getOwnProfileCompleteness: resolves({ score: 100 }),
            addOwnSkill: resolves({ id: 'skill-1' }),
            updateOwnSkillProficiency: resolves({
              id: 'skill-1',
            }),
            removeOwnSkill: resolves(undefined),
            addOwnCertification: resolves({ id: 'cert-1' }),
            updateOwnCertification: resolves({ id: 'cert-1' }),
            removeOwnCertification: resolves(undefined),
            listEmployees: resolves({ data: [] }),
            getEmployeeById: jest.fn(
              async (
                id: string,
                viewer?: { employeeId: string | null; canReadAll: boolean },
              ) => {
                if (
                  viewer &&
                  !viewer.canReadAll &&
                  viewer.employeeId !== id
                ) {
                  throw new ForbiddenException(
                    'You do not have permission to view this employee profile',
                  );
                }
                return { id };
              },
            ),
            getProfileCompleteness: resolves({ score: 100 }),
            listEmployeeCertifications: resolves({ data: [] }),
            createEmployee: resolves({ id: 'employee-1' }),
          },
        },
        {
          provide: EmployeeMatchingDataService,
          useValue: {
            createDomainExperience: resolves({ id: 'experience-1' }),
            updateDomainExperience: resolves({ id: 'experience-1' }),
            deleteDomainExperience: resolves(undefined),
            updatePreference: resolves({ id: 'preference-1' }),
          },
        },
        {
          provide: BulkImportService,
          useValue: {},
        },
        {
          provide: SkillsService,
          useValue: {
            listSkills: resolves({ data: [] }),
            createSkill: resolves({ id: 'skill-1' }),
            updateSkill: resolves({ id: 'skill-1' }),
          },
        },
        {
          provide: AnalyticsService,
          useValue: {
            getMonthlyUtilization: resolves({ data: [] }),
            getWorkforceDashboard: resolves({ data: [] }),
            getEmployeeDashboard: resolves({ data: [] }),
          },
        },
        {
          provide: AuditService,
          useValue: {
            listAuditLogs: resolves({ data: [] }),
            listRetentionPolicies: resolves({ data: [] }),
            upsertRetentionPolicy: resolves({ id: 'policy-1' }),
            getAuditLog: resolves({ id: 'audit-1' }),
          },
        },
        {
          provide: ResourceRequestShortlistService,
          useValue: {
            listShortlist: resolves([]),
            addCandidate: resolves({ id: 'shortlist-1' }),
            updateNotes: resolves({ id: 'shortlist-1' }),
            removeCandidate: resolves({ success: true }),
          },
        },
        {
          provide: CertificationReimbursementService,
          useValue: {
            create: resolves({ id: 'reimbursement-1' }),
            updateDraft: resolves({ id: 'reimbursement-1' }),
            submit: resolves({ id: 'reimbursement-1' }),
            cancel: resolves({ id: 'reimbursement-1' }),
            listOwn: resolves({ data: [] }),
            listForReview: resolves({ data: [] }),
            get: resolves({ id: 'reimbursement-1' }),
            approve: resolves({ id: 'reimbursement-1' }),
            reject: resolves({ id: 'reimbursement-1' }),
            markPaid: resolves({ id: 'reimbursement-1' }),
          },
        },
        {
          provide: EmployeeDocumentService,
          useValue: {
            upload: resolves({ id: 'document-1' }),
            list: jest.fn(async (_employeeId: string, actor: AuthenticatedUser) => {
              if (actor.roles.includes('LEARNING_AND_DEVELOPMENT')) {
                throw new ForbiddenException(
                  'You are not authorized to access employee documents',
                );
              }
              return [];
            }),
            download: jest.fn(
              async (
                _employeeId: string,
                _documentId: string,
                actor: AuthenticatedUser,
              ) => {
                if (actor.roles.includes('LEARNING_AND_DEVELOPMENT')) {
                  throw new ForbiddenException(
                    'You are not authorized to access employee documents',
                  );
                }
                return {
                  document: {
                    originalFilename: 'resume.pdf',
                    mimeType: 'application/pdf',
                  },
                  content: Buffer.from('%PDF-test'),
                };
              },
            ),
            replace: resolves({ id: 'document-1' }),
            remove: resolves({ success: true }),
          },
        },
        {
          provide: LearningService,
          useValue: {
            create: resolves({ id: 'recommendation-1' }),
            list: resolves({ data: [] }),
            listOwn: resolves({ data: [] }),
            get: resolves({ id: 'recommendation-1' }),
            updateStatus: resolves({ id: 'recommendation-1' }),
          },
        },
        {
          provide: SkillGapService,
          useValue: {
            analyze: resolves({ employeeId: 'employee-1', gaps: [] }),
          },
        },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    await app.listen(0, '127.0.0.1');
    const address = app.getHttpServer().address();
    if (!address || typeof address === 'string') {
      throw new Error('Test server did not expose a TCP address');
    }
    baseUrl = `http://127.0.0.1:${address.port}/api`;
    jwtService = app.get(JwtService);
  });

  afterAll(async () => {
    await app.close();
  });

  const tokenFor = async (role: string) =>
    jwtService.signAsync(
      { sub: principals[role].id, email: principals[role].email, type: 'access' },
      {
        secret: process.env.JWT_ACCESS_SECRET,
        expiresIn: 900,
      },
    );

  const request = async (
    method: string,
    path: string,
    role?: string,
    body?: Record<string, unknown>,
    multipart = false,
  ) => {
    const headers: Record<string, string> = {};
    if (role) {
      headers.Authorization = `Bearer ${await tokenFor(role)}`;
    }
    let requestBody: BodyInit | undefined;
    if (multipart) {
      const form = new FormData();
      form.append(
        'file',
        new Blob([Buffer.from('%PDF-test')], { type: 'application/pdf' }),
        'resume.pdf',
      );
      requestBody = form;
    } else if (body) {
      requestBody = JSON.stringify(body);
    }

    return fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...headers,
        ...(!multipart && body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: requestBody,
    });
  };

  const cases = [
    { method: 'GET', path: '/users', allowed: ['ADMIN'] },
    { method: 'GET', path: '/users/roles', allowed: ['ADMIN'] },
    { method: 'GET', path: '/audit-logs', allowed: ['ADMIN'] },
    { method: 'GET', path: '/projects', allowed: ['ADMIN', 'PROJECT_MANAGER', 'RESOURCE_MANAGER'] },
    { method: 'POST', path: '/projects', allowed: ['ADMIN', 'PROJECT_MANAGER', 'RESOURCE_MANAGER'], body: { name: 'Project' } },
    { method: 'GET', path: '/resource-requests', allowed: ['ADMIN', 'PROJECT_MANAGER', 'RESOURCE_MANAGER', 'EMPLOYEE'] },
    { method: 'POST', path: '/resource-requests', allowed: ['ADMIN', 'PROJECT_MANAGER'], body: {} },
    { method: 'PATCH', path: '/resource-requests/request-1/interview', allowed: ['ADMIN', 'PROJECT_MANAGER'], body: { status: 'PENDING' } },
    { method: 'POST', path: '/resource-requests/expire-overdue', allowed: ['ADMIN', 'RESOURCE_MANAGER'] },
    { method: 'PATCH', path: '/resource-requests/request-1/status', allowed: ['ADMIN', 'RESOURCE_MANAGER'], body: { status: 'APPROVED' } },
    { method: 'GET', path: '/employees', allowed: ['ADMIN', 'PROJECT_MANAGER', 'RESOURCE_MANAGER', 'LEARNING_AND_DEVELOPMENT', 'EMPLOYEE'] },
    { method: 'GET', path: '/employees/other-employee', allowed: ['ADMIN', 'PROJECT_MANAGER', 'RESOURCE_MANAGER', 'LEARNING_AND_DEVELOPMENT'] },
    { method: 'GET', path: '/employees/me', allowed: ['ADMIN', 'EMPLOYEE'] },
    { method: 'POST', path: '/employees/me/domain-experience', allowed: ['ADMIN', 'EMPLOYEE'], body: { domain: 'Banking', yearsOfExperience: 5 } },
    { method: 'PUT', path: '/employees/me/preferences', allowed: ['ADMIN', 'EMPLOYEE'], body: { preferredLocations: ['Bengaluru'] } },
    { method: 'POST', path: '/employees/employee-1/domain-experience', allowed: ['ADMIN', 'RESOURCE_MANAGER'], body: { domain: 'Banking', yearsOfExperience: 5 } },
    { method: 'PUT', path: '/employees/employee-1/preferences', allowed: ['ADMIN', 'RESOURCE_MANAGER'], body: { preferredLocations: ['Bengaluru'] } },
    { method: 'POST', path: '/employees', allowed: ['ADMIN', 'RESOURCE_MANAGER'], body: {} },
    { method: 'GET', path: '/allocations', allowed: ['ADMIN', 'PROJECT_MANAGER', 'RESOURCE_MANAGER', 'EMPLOYEE'] },
    { method: 'GET', path: '/allocations/matches/request-1', allowed: ['ADMIN', 'PROJECT_MANAGER', 'RESOURCE_MANAGER'] },
    { method: 'POST', path: '/allocations/auto-recommendations/request-1', allowed: ['ADMIN', 'RESOURCE_MANAGER'], body: {} },
    { method: 'POST', path: '/allocations/auto-recommendations/request-1/confirm', allowed: ['ADMIN', 'RESOURCE_MANAGER'], body: { selectedCandidates: [{ employeeId: 'employee-1' }] } },
    { method: 'GET', path: '/allocations/auto-recommendations/request-1/decisions', allowed: ['ADMIN', 'PROJECT_MANAGER', 'RESOURCE_MANAGER', 'EMPLOYEE'] },
    { method: 'GET', path: '/resource-requests/request-1/shortlist', allowed: ['ADMIN', 'PROJECT_MANAGER', 'RESOURCE_MANAGER'] },
    { method: 'POST', path: '/resource-requests/request-1/shortlist', allowed: ['ADMIN', 'PROJECT_MANAGER', 'RESOURCE_MANAGER'], body: { employeeId: 'employee-1' } },
    { method: 'PATCH', path: '/resource-requests/request-1/shortlist/employee-1', allowed: ['ADMIN', 'PROJECT_MANAGER', 'RESOURCE_MANAGER'], body: { notes: 'Strong match' } },
    { method: 'DELETE', path: '/resource-requests/request-1/shortlist/employee-1', allowed: ['ADMIN', 'PROJECT_MANAGER', 'RESOURCE_MANAGER'] },
    { method: 'POST', path: '/allocations', allowed: ['ADMIN', 'PROJECT_MANAGER', 'RESOURCE_MANAGER'], body: {} },
    { method: 'PATCH', path: '/allocations/allocation-1/status', allowed: ['ADMIN', 'RESOURCE_MANAGER'], body: { status: 'CONFIRMED' } },
    { method: 'PUT', path: '/allocations/allocation-1', allowed: ['ADMIN', 'RESOURCE_MANAGER'], body: {} },
    { method: 'GET', path: '/analytics/workforce', allowed: ['ADMIN', 'RESOURCE_MANAGER'] },
    { method: 'GET', path: '/analytics/employee', allowed: ['ADMIN', 'EMPLOYEE'] },
    { method: 'GET', path: '/skills', allowed: ['ADMIN', 'PROJECT_MANAGER', 'RESOURCE_MANAGER', 'LEARNING_AND_DEVELOPMENT', 'EMPLOYEE'] },
    { method: 'POST', path: '/skills', allowed: ['ADMIN', 'LEARNING_AND_DEVELOPMENT'], body: { name: 'Skill' } },
    { method: 'POST', path: '/certification-reimbursements', allowed: ['ADMIN', 'EMPLOYEE'], body: {} },
    { method: 'GET', path: '/certification-reimbursements/my', allowed: ['ADMIN', 'EMPLOYEE'] },
    { method: 'GET', path: '/certification-reimbursements', allowed: ['ADMIN', 'LEARNING_AND_DEVELOPMENT'] },
    { method: 'GET', path: '/certification-reimbursements/reimbursement-1', allowed: ['ADMIN', 'LEARNING_AND_DEVELOPMENT', 'EMPLOYEE'] },
    { method: 'PUT', path: '/certification-reimbursements/reimbursement-1', allowed: ['ADMIN', 'EMPLOYEE'], body: {} },
    { method: 'POST', path: '/certification-reimbursements/reimbursement-1/submit', allowed: ['ADMIN', 'EMPLOYEE'] },
    { method: 'POST', path: '/certification-reimbursements/reimbursement-1/cancel', allowed: ['ADMIN', 'EMPLOYEE'] },
    { method: 'POST', path: '/certification-reimbursements/reimbursement-1/approve', allowed: ['ADMIN', 'LEARNING_AND_DEVELOPMENT'], body: {} },
    { method: 'POST', path: '/certification-reimbursements/reimbursement-1/reject', allowed: ['ADMIN', 'LEARNING_AND_DEVELOPMENT'], body: { reviewRemarks: 'Not eligible' } },
    { method: 'POST', path: '/certification-reimbursements/reimbursement-1/mark-paid', allowed: ['ADMIN', 'LEARNING_AND_DEVELOPMENT'] },
    { method: 'POST', path: '/employees/me/documents', allowed: ['ADMIN', 'EMPLOYEE'], multipart: true },
    { method: 'GET', path: '/employees/me/documents', allowed: ['ADMIN', 'EMPLOYEE'] },
    { method: 'GET', path: '/employees/me/documents/document-1/download', allowed: ['ADMIN', 'EMPLOYEE'] },
    { method: 'PUT', path: '/employees/me/documents/document-1', allowed: ['ADMIN', 'EMPLOYEE'], multipart: true },
    { method: 'DELETE', path: '/employees/me/documents/document-1', allowed: ['ADMIN', 'EMPLOYEE'] },
    { method: 'POST', path: '/employees/employee-1/documents', allowed: ['ADMIN', 'RESOURCE_MANAGER'], multipart: true },
    { method: 'GET', path: '/employees/employee-1/documents', allowed: ['ADMIN', 'PROJECT_MANAGER', 'RESOURCE_MANAGER'] },
    { method: 'GET', path: '/employees/employee-1/documents/document-1/download', allowed: ['ADMIN', 'PROJECT_MANAGER', 'RESOURCE_MANAGER'] },
    { method: 'PUT', path: '/employees/employee-1/documents/document-1', allowed: ['ADMIN', 'RESOURCE_MANAGER'], multipart: true },
    { method: 'DELETE', path: '/employees/employee-1/documents/document-1', allowed: ['ADMIN', 'RESOURCE_MANAGER'] },
    { method: 'GET', path: '/learning/skill-gaps/employee-1', allowed: ['ADMIN', 'LEARNING_AND_DEVELOPMENT', 'EMPLOYEE'] },
    { method: 'GET', path: '/learning/recommendations/my', allowed: ['ADMIN', 'EMPLOYEE'] },
    { method: 'GET', path: '/learning/recommendations', allowed: ['ADMIN', 'LEARNING_AND_DEVELOPMENT'] },
    { method: 'POST', path: '/learning/recommendations', allowed: ['ADMIN', 'LEARNING_AND_DEVELOPMENT'], body: {} },
    { method: 'GET', path: '/learning/recommendations/recommendation-1', allowed: ['ADMIN', 'LEARNING_AND_DEVELOPMENT', 'EMPLOYEE'] },
    { method: 'PATCH', path: '/learning/recommendations/recommendation-1/status', allowed: ['ADMIN', 'EMPLOYEE'], body: { status: 'ACCEPTED' } },
  ];

  it.each(cases)(
    '$method $path requires authentication and enforces role permissions',
    async ({ method, path, allowed, body, multipart }) => {
      const unauthenticated = await request(
        method,
        path,
        undefined,
        body,
        multipart,
      );
      expect(unauthenticated.status).toBe(401);

      for (const role of Object.keys(principals)) {
        const response = await request(
          method,
          path,
          role,
          body,
          multipart,
        );
        if (allowed.includes(role)) {
          expect(response.status).toBeLessThan(300);
        } else {
          expect(response.status).toBe(403);
        }
      }
    },
  );

  it('ignores a client-supplied actor id and uses the authenticated principal', async () => {
    allocationCreate.mockClear();

    const response = await request('POST', '/allocations', 'PROJECT_MANAGER', {
      actorId: 'admin-user',
      employeeId: 'employee-1',
      projectId: 'project-1',
      allocationPercentage: 50,
    });

    expect(response.status).toBeLessThan(300);
    expect(allocationCreate).toHaveBeenCalledWith(
      expect.objectContaining({ actorId: 'admin-user' }),
      'project_manager-user',
    );
  });

  it('uses the union of permissions for a multi-role principal', async () => {
    const principal = {
      ...principals.EMPLOYEE,
      id: 'multi-role-user',
      roles: ['EMPLOYEE', 'LEARNING_AND_DEVELOPMENT'],
      permissions: Array.from(
        new Set([
          ...principals.EMPLOYEE.permissions,
          ...principals.LEARNING_AND_DEVELOPMENT.permissions,
        ]),
      ),
    };
    (
      app.get(AuthService).getPrincipal as jest.Mock<
        (userId: string) => Promise<AuthenticatedUser>
      >
    ).mockResolvedValue(principal);
    const token = await jwtService.signAsync(
      { sub: principal.id, email: principal.email, type: 'access' },
      { secret: process.env.JWT_ACCESS_SECRET, expiresIn: 900 },
    );

    const response = await fetch(`${baseUrl}/skills`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(response.status).toBeLessThan(300);
  });
});
