jest.mock('@nestjs/common', () => ({
  BadRequestException: class BadRequestException extends Error {},
  ForbiddenException: class ForbiddenException extends Error {},
  NotFoundException: class NotFoundException extends Error {},
  Injectable: () => (target: any) => target,
}));

jest.mock('../prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

import { AnalyticsService } from './analytics.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedUser } from '../auth/auth.types';

const manager: AuthenticatedUser = {
  id: 'manager-user',
  email: 'manager@example.test',
  displayName: 'Resource Manager',
  employeeId: null,
  roles: ['RESOURCE_MANAGER'],
  permissions: [
    'analytics.read',
    'employees.read.all',
    'requests.read',
    'allocations.read',
  ],
};

const employee: AuthenticatedUser = {
  id: 'employee-user',
  email: 'employee@example.test',
  displayName: 'Employee',
  employeeId: 'employee-1',
  roles: ['EMPLOYEE'],
  permissions: ['employees.read.own', 'requests.read', 'allocations.read'],
};

const createPrisma = () => ({
  employee: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
  },
  allocation: {
    findMany: jest.fn(),
  },
  resourceRequest: {
    findMany: jest.fn(),
  },
  approvalHistory: {
    findMany: jest.fn(),
  },
});

describe('AnalyticsService dashboards', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-11-30T12:00:00.000Z'));
  });

  afterEach(() => jest.useRealTimers());

  it('calculates utilization and overlap conflicts from persisted allocations', async () => {
    const prisma = createPrisma();
    prisma.employee.findMany.mockResolvedValue([
      {
        id: 'employee-1',
        firstName: 'Asha',
        lastName: 'Rao',
        title: 'Engineer',
        availabilityPercentage: 100,
      },
      {
        id: 'employee-2',
        firstName: 'Vikram',
        lastName: 'Singh',
        title: 'Architect',
        availabilityPercentage: 100,
      },
    ]);
    prisma.allocation.findMany.mockResolvedValue([
      {
        id: 'allocation-1',
        employeeId: 'employee-1',
        allocationPercentage: 60,
        startDate: new Date('2026-11-01T00:00:00Z'),
        endDate: new Date('2026-12-31T00:00:00Z'),
        status: 'CONFIRMED',
        resourceRequest: {
          id: 'request-1',
          project: {
            id: 'project-1',
            name: 'Digital Harbor',
            code: 'DH-1',
            customer: 'Internal',
          },
        },
      },
      {
        id: 'allocation-2',
        employeeId: 'employee-1',
        allocationPercentage: 50,
        startDate: new Date('2026-11-15T00:00:00Z'),
        endDate: null,
        status: 'PENDING',
        resourceRequest: {
          id: 'request-2',
          project: {
            id: 'project-2',
            name: 'Cloud Modernization',
            code: 'CM-1',
            customer: 'Internal',
          },
        },
      },
      {
        id: 'allocation-3',
        employeeId: 'employee-2',
        allocationPercentage: 40,
        startDate: new Date('2026-11-01T00:00:00Z'),
        endDate: null,
        status: 'CONFIRMED',
        resourceRequest: null,
      },
    ]);
    prisma.resourceRequest.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const service = new AnalyticsService(prisma as unknown as PrismaService);
    const result = await service.getWorkforceDashboard(
      { from: '2026-11-01', to: '2026-12-31' },
      manager,
    );

    expect(result.workforce).toEqual({
      totalEmployees: 2,
      eligibleCapacity: 200,
      allocatedCapacity: 140,
      availableCapacity: 60,
      rawAllocatedCapacity: 150,
      utilizationPercentage: 70,
      availableEmployees: 0,
      partiallyAllocatedEmployees: 1,
      fullyAllocatedEmployees: 1,
    });
    expect(result.conflicts).toHaveLength(1);
    expect(result.conflicts[0]).toMatchObject({
      employeeId: 'employee-1',
      employeeName: 'Asha Rao',
      allocatedPercentage: 110,
    });
    expect(result.allocationDistribution).toHaveLength(2);
  });

  it('returns zero metrics for an empty workforce and empty request datasets', async () => {
    const prisma = createPrisma();
    prisma.employee.findMany.mockResolvedValue([]);
    prisma.allocation.findMany.mockResolvedValue([]);
    prisma.resourceRequest.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const service = new AnalyticsService(prisma as unknown as PrismaService);
    const result = await service.getWorkforceDashboard(
      { from: '2026-11-01', to: '2026-11-30' },
      manager,
    );

    expect(result.workforce.utilizationPercentage).toBe(0);
    expect(result.workforce.totalEmployees).toBe(0);
    expect(result.requests.total).toBe(0);
    expect(result.requests.pendingApprovals.total).toBe(0);
    expect(result.allocationDistribution).toEqual([]);
  });

  it('uses persisted submit history for current approval ageing', async () => {
    const prisma = createPrisma();
    prisma.employee.findMany.mockResolvedValue([]);
    prisma.allocation.findMany.mockResolvedValue([]);
    prisma.resourceRequest.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          id: 'request-1',
          title: 'Cloud engineer',
          status: 'SUBMITTED',
          priority: 1,
          createdAt: new Date('2026-11-20T00:00:00Z'),
          expectedFulfillmentDate: null,
          project: { id: 'project-1', name: 'Cloud Modernization' },
        },
      ])
      .mockResolvedValueOnce([
        {
          id: 'request-1',
          title: 'Cloud engineer',
          status: 'SUBMITTED',
          priority: 1,
          expectedFulfillmentDate: null,
          project: { id: 'project-1', name: 'Cloud Modernization' },
        },
      ]);
    prisma.approvalHistory.findMany.mockResolvedValue([
      {
        id: 'history-2',
        resourceRequestId: 'request-1',
        createdAt: new Date('2026-11-25T00:00:00Z'),
      },
      {
        id: 'history-1',
        resourceRequestId: 'request-1',
        createdAt: new Date('2026-11-21T00:00:00Z'),
      },
    ]);

    const service = new AnalyticsService(prisma as unknown as PrismaService);
    const result = await service.getWorkforceDashboard(
      { from: '2026-11-01', to: '2026-11-30' },
      manager,
    );

    expect(result.requests.pendingApprovals.total).toBe(1);
    expect(result.requests.pendingApprovals.items[0]).toMatchObject({
      submittedAt: '2026-11-21T00:00:00.000Z',
      ageDays: 9,
    });
  });

  it('rejects workforce analytics without workforce visibility permission', async () => {
    const prisma = createPrisma();
    const service = new AnalyticsService(prisma as unknown as PrismaService);

    await expect(
      service.getWorkforceDashboard(
        { from: '2026-11-01', to: '2026-11-30' },
        { ...manager, permissions: ['analytics.read'] },
      ),
    ).rejects.toThrow('workforce visibility permission');
    expect(prisma.employee.findMany).not.toHaveBeenCalled();
  });

  it('returns only the authenticated employee profile and self allocations', async () => {
    const prisma = createPrisma();
    prisma.employee.findUnique.mockResolvedValue({
      id: 'employee-1',
      firstName: 'Asha',
      lastName: 'Rao',
      email: 'employee@example.test',
      phone: null,
      title: 'Engineer',
      workMode: 'REMOTE',
      shift: 'MORNING',
      location: null,
      availabilityPercentage: 100,
      hireDate: new Date('2024-01-01T00:00:00Z'),
      skills: [
        {
          proficiencyLevel: 5,
          yearsOfExperience: 6,
          skill: { id: 'skill-1', name: 'React' },
        },
      ],
      certifications: [
        {
          id: 'cert-1',
          name: 'AWS',
          expiryDate: new Date('2026-12-15T00:00:00Z'),
          status: 'ACTIVE',
        },
      ],
    });
    prisma.allocation.findMany.mockResolvedValue([
      {
        id: 'allocation-1',
        resourceRequestId: 'request-1',
        allocationPercentage: 60,
        startDate: new Date('2026-11-01T00:00:00Z'),
        endDate: new Date('2027-01-01T00:00:00Z'),
        status: 'CONFIRMED',
        resourceRequest: {
          id: 'request-1',
          title: 'Platform engineer',
          project: {
            id: 'project-1',
            name: 'Digital Harbor',
            customer: 'Internal',
          },
        },
      },
    ]);
    prisma.resourceRequest.findMany.mockResolvedValue([]);

    const service = new AnalyticsService(prisma as unknown as PrismaService);
    const result = await service.getEmployeeDashboard(
      { from: '2026-11-01', to: '2026-12-31' },
      employee,
    );

    expect(prisma.employee.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'employee-1' } }),
    );
    expect(prisma.allocation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ employeeId: 'employee-1' }),
      }),
    );
    expect(result.allocations.currentAllocatedPercentage).toBe(60);
    expect(result.allocations.availableCapacity).toBe(40);
    expect(result.profile.completionPercentage).toBe(80);
    expect(result.certificationAlerts).toHaveLength(1);
  });

  it('requires a linked employee profile for the employee dashboard', async () => {
    const prisma = createPrisma();
    const service = new AnalyticsService(prisma as unknown as PrismaService);

    await expect(
      service.getEmployeeDashboard(
        { from: '2026-11-01', to: '2026-11-30' },
        { ...employee, employeeId: null },
      ),
    ).rejects.toThrow('No employee profile is linked to your account');
    expect(prisma.employee.findUnique).not.toHaveBeenCalled();
  });
});
