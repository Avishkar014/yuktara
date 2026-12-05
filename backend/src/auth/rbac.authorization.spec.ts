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
import { EmployeesController } from '../employees/employees.controller';
import { EmployeesService } from '../employees/employees.service';
import { BulkImportService } from '../employees/bulk-import/bulk-import.service';
import { SkillsController } from '../skills/skills.controller';
import { SkillsService } from '../skills/skills.service';
import { AnalyticsController } from '../analytics/analytics.controller';
import { AnalyticsService } from '../analytics/analytics.service';
import { AuditController } from '../audit/audit.controller';
import { AuditService } from '../audit/audit.service';
import { ResourceRequestShortlistController } from '../allocations/resource-request-shortlist.controller';
import { ResourceRequestShortlistService } from '../allocations/resource-request-shortlist.service';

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
  ],
  EMPLOYEE: [
    'employees.read.own',
    'employees.update.own',
    'skills.read',
    'requests.read',
    'allocations.read',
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
        SkillsController,
        AnalyticsController,
        AuditController,
        ResourceRequestShortlistController,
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
  ) => {
    const headers: Record<string, string> = {};
    if (role) {
      headers.Authorization = `Bearer ${await tokenFor(role)}`;
    }
    return fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...headers,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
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
    { method: 'PATCH', path: '/resource-requests/request-1/status', allowed: ['ADMIN', 'RESOURCE_MANAGER'], body: { status: 'APPROVED' } },
    { method: 'GET', path: '/employees', allowed: ['ADMIN', 'PROJECT_MANAGER', 'RESOURCE_MANAGER', 'LEARNING_AND_DEVELOPMENT', 'EMPLOYEE'] },
    { method: 'GET', path: '/employees/other-employee', allowed: ['ADMIN', 'PROJECT_MANAGER', 'RESOURCE_MANAGER', 'LEARNING_AND_DEVELOPMENT'] },
    { method: 'GET', path: '/employees/me', allowed: ['ADMIN', 'EMPLOYEE'] },
    { method: 'POST', path: '/employees', allowed: ['ADMIN', 'RESOURCE_MANAGER'], body: {} },
    { method: 'GET', path: '/allocations', allowed: ['ADMIN', 'PROJECT_MANAGER', 'RESOURCE_MANAGER', 'EMPLOYEE'] },
    { method: 'GET', path: '/allocations/matches/request-1', allowed: ['ADMIN', 'PROJECT_MANAGER', 'RESOURCE_MANAGER'] },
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
  ];

  it.each(cases)(
    '$method $path requires authentication and enforces role permissions',
    async ({ method, path, allowed, body }) => {
      const unauthenticated = await request(method, path, undefined, body);
      expect(unauthenticated.status).toBe(401);

      for (const role of Object.keys(principals)) {
        const response = await request(method, path, role, body);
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
