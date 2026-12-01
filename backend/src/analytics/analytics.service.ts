import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { RequestStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedUser } from '../auth/auth.types';
import { DashboardQueryDto } from './dashboard-query.dto';
import { computeProfileCompleteness } from '../employees/profile-completeness';

export interface MonthlyUtilization {
  name: string;
  utilization: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const ACTIVE_ALLOCATION_STATUSES = ['PENDING', 'CONFIRMED'] as const;
const TERMINAL_REQUEST_STATUSES = new Set<RequestStatus>([
  'REJECTED',
  'FULFILLED',
  'CANCELLED',
  'EXPIRED',
]);

type DateWindow = {
  from: Date;
  to: Date;
  fromIso: string;
  toIso: string;
};

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getMonthlyUtilization() {
    const now = new Date();
    const months = this.getMonthWindows(now, 6);
    const [employees, projects, pendingRequests, allocations] =
      await Promise.all([
        this.prisma.employee.findMany({
          where: { status: 'ACTIVE' },
          select: { id: true, availabilityPercentage: true },
        }),
        this.prisma.project.count({ where: { status: 'ACTIVE' } }),
        this.prisma.resourceRequest.count({
          where: { status: { in: ['DRAFT', 'SUBMITTED'] } },
        }),
        this.prisma.allocation.findMany({
          where: { status: { in: [...ACTIVE_ALLOCATION_STATUSES] } },
          select: {
            startDate: true,
            endDate: true,
            allocationPercentage: true,
          },
        }),
      ]);

    const data: MonthlyUtilization[] = months.map((month) => {
      const activeAllocationPercentage = allocations
        .filter((allocation) => {
          const allocationStart = new Date(allocation.startDate);
          const allocationEnd = allocation.endDate
            ? new Date(allocation.endDate)
            : new Date(now);
          return allocationStart <= month.end && allocationEnd >= month.start;
        })
        .reduce(
          (total, allocation) => total + allocation.allocationPercentage,
          0,
        );

      const capacity = Math.max(employees.length * 100, 100);
      return {
        name: month.label,
        utilization: Math.min(
          100,
          Math.round((activeAllocationPercentage / capacity) * 1000) / 10,
        ),
      };
    });

    const availableWorkforce = employees.filter(
      (employee) => employee.availabilityPercentage > 0,
    ).length;
    const averageUtilization =
      data.length === 0
        ? 0
        : Math.round(
            (data.reduce((total, month) => total + month.utilization, 0) /
              data.length) *
              10,
          ) / 10;

    return {
      data,
      metrics: {
        averageUtilization,
        activeProjects: projects,
        pendingRequests,
        availableWorkforce,
      },
    };
  }

  async getWorkforceDashboard(
    query: DashboardQueryDto,
    user: AuthenticatedUser,
  ) {
    if (!user.permissions.includes('employees.read.all')) {
      throw new ForbiddenException(
        'Workforce dashboard access requires workforce visibility permission',
      );
    }

    const window = this.resolveWindow(query);
    const [employees, allocations, requests, submittedRequests, openRequests] =
      await Promise.all([
        this.prisma.employee.findMany({
          where: { status: 'ACTIVE', hireDate: { lte: window.to } },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            title: true,
            availabilityPercentage: true,
            hireDate: true,
          },
          orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }, { id: 'asc' }],
        }),
        this.prisma.allocation.findMany({
          where: {
            status: { in: [...ACTIVE_ALLOCATION_STATUSES] },
            startDate: { lte: window.to },
            OR: [{ endDate: null }, { endDate: { gte: window.from } }],
          },
          select: {
            id: true,
            employeeId: true,
            allocationPercentage: true,
            startDate: true,
            endDate: true,
            status: true,
            resourceRequest: {
              select: {
                id: true,
                project: {
                  select: {
                    id: true,
                    name: true,
                    code: true,
                    customer: true,
                  },
                },
              },
            },
          },
          orderBy: [
            { startDate: 'asc' },
            { employeeId: 'asc' },
            { id: 'asc' },
          ],
        }),
        this.prisma.resourceRequest.findMany({
          where: { createdAt: { gte: window.from, lte: window.to } },
          select: {
            id: true,
            title: true,
            status: true,
            priority: true,
            createdAt: true,
            expectedFulfillmentDate: true,
            project: { select: { id: true, name: true } },
          },
          orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        }),
        this.prisma.resourceRequest.findMany({
          where: { status: 'SUBMITTED' },
          select: {
            id: true,
            title: true,
            status: true,
            priority: true,
            createdAt: true,
            expectedFulfillmentDate: true,
            project: { select: { id: true, name: true } },
          },
          orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        }),
        this.prisma.resourceRequest.findMany({
          where: { status: { notIn: [...TERMINAL_REQUEST_STATUSES] } },
          select: {
            id: true,
            title: true,
            status: true,
            priority: true,
            expectedFulfillmentDate: true,
            project: { select: { id: true, name: true } },
          },
          orderBy: [{ priority: 'asc' }, { id: 'asc' }],
        }),
      ]);
    const approvalHistories = submittedRequests.length
      ? await this.prisma.approvalHistory.findMany({
          where: {
            resourceRequestId: { in: submittedRequests.map((request) => request.id) },
            action: 'SUBMIT',
            newStatus: 'SUBMITTED',
          },
          select: {
            id: true,
            resourceRequestId: true,
            createdAt: true,
          },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        })
      : [];

    const employeeById = new Map(
      employees.map((employee) => [employee.id, employee]),
    );
    const allocationsByEmployee = this.groupBy(
      allocations,
      (allocation) => allocation.employeeId,
    );

    const eligibleCapacity = employees.reduce(
      (total, employee) =>
        total + this.clampCapacity(employee.availabilityPercentage),
      0,
    );

    let rawAllocatedCapacity = 0;
    let effectiveAllocatedCapacity = 0;
    let availableEmployees = 0;
    let partiallyAllocatedEmployees = 0;
    let fullyAllocatedEmployees = 0;

    for (const employee of employees) {
      const capacity = this.clampCapacity(employee.availabilityPercentage);
      const allocationTotal = this.sumAllocationsAtDate(
        allocationsByEmployee.get(employee.id) ?? [],
        window.to,
      );
      rawAllocatedCapacity += allocationTotal;
      effectiveAllocatedCapacity += Math.min(capacity, allocationTotal);

      if (allocationTotal <= 0) availableEmployees += 1;
      else if (allocationTotal >= capacity) fullyAllocatedEmployees += 1;
      else partiallyAllocatedEmployees += 1;
    }

    const utilizationPercentage = eligibleCapacity
      ? this.round((effectiveAllocatedCapacity / eligibleCapacity) * 100, 1)
      : 0;

    const projectDistribution = new Map<string, any>();
    for (const allocation of allocations) {
      const project = allocation.resourceRequest?.project;
      if (!project) continue;
      const existing = projectDistribution.get(project.id) ?? {
        projectId: project.id,
        projectName: project.name,
        projectCode: project.code,
        customer: project.customer,
        employeeCount: 0,
        allocationPercentage: 0,
      };
      existing.allocationPercentage += allocation.allocationPercentage;
      existing.employeeCount += 1;
      projectDistribution.set(project.id, existing);
    }

    const pendingApprovals = this.buildPendingApprovals(
      submittedRequests,
      approvalHistories,
    );
    const fulfillmentRisk = this.buildFulfillmentRisk(openRequests);
    const upcomingAvailability = this.buildUpcomingAvailability(
      window,
      employees,
      allocationsByEmployee,
    );
    const upcomingAllocationEnds = allocations
      .filter(
        (allocation) =>
          allocation.status === 'CONFIRMED' &&
          allocation.endDate &&
          new Date(allocation.endDate) >= window.from &&
          new Date(allocation.endDate) <= window.to,
      )
      .map((allocation) => ({
        allocationId: allocation.id,
        employeeId: allocation.employeeId,
        employeeName: this.employeeName(employeeById.get(allocation.employeeId)),
        projectName:
          allocation.resourceRequest?.project?.name ?? 'Unassigned allocation',
        endDate: new Date(allocation.endDate!).toISOString(),
        allocationPercentage: allocation.allocationPercentage,
      }))
      .sort((left, right) => left.endDate.localeCompare(right.endDate));

    return {
      period: { from: window.fromIso, to: window.toIso },
      workforce: {
        totalEmployees: employees.length,
        eligibleCapacity,
        allocatedCapacity: this.round(effectiveAllocatedCapacity, 1),
        availableCapacity: this.round(
          Math.max(0, eligibleCapacity - effectiveAllocatedCapacity),
          1,
        ),
        rawAllocatedCapacity: this.round(rawAllocatedCapacity, 1),
        utilizationPercentage,
        availableEmployees,
        partiallyAllocatedEmployees,
        fullyAllocatedEmployees,
      },
      utilizationTrend: this.buildUtilizationTrend(
        window,
        employees,
        allocationsByEmployee,
      ),
      allocationDistribution: [...projectDistribution.values()]
        .map((project) => ({
          ...project,
          allocationPercentage: this.round(project.allocationPercentage, 1),
        }))
        .sort(
          (left, right) =>
            right.allocationPercentage - left.allocationPercentage ||
            left.projectName.localeCompare(right.projectName),
        ),
      upcomingAvailability,
      conflicts: this.findCapacityConflicts(allocations, employeeById),
      requests: {
        total: requests.length,
        pendingApprovals,
        byStatus: this.groupCount(requests, (request) => request.status),
        byPriority: this.groupCount(requests, (request) =>
          String(request.priority),
        ),
        fulfillmentRisk,
      },
      upcomingAllocationEnds,
      assumptions: [
        'Employee states are measured at the inclusive reporting-period end.',
        'Monthly utilization trend uses eligible employees hired by each month end and allocation capacity at each month end; no partial-month proration is applied.',
        'Eligible workforce includes active employees hired on or before the reporting-period end.',
        'Utilization divides effective allocated capacity by eligible workforce capacity; both are capacity percentage points.',
        'Per-employee allocation totals above 100% are clamped for utilization but retained in conflict reporting.',
        'Pending approval age starts at the earliest persisted SUBMIT approval-history event.',
        'Request status and priority groupings use requests created within the selected reporting period.',
        'Expected fulfilment risk includes non-terminal requests whose persisted expected date is within seven days or overdue.',
      ],
    };
  }

  async getEmployeeDashboard(
    query: DashboardQueryDto,
    user: AuthenticatedUser,
  ) {
    if (!user.employeeId) {
      throw new NotFoundException(
        'No employee profile is linked to your account. Contact HR to link or create your employee profile.',
      );
    }

    const window = this.resolveWindow(query);
    const opportunitiesAuthorized =
      user.permissions.includes('requests.read') &&
      user.permissions.includes('allocations.read');

    const [employee, allocations, requests] = await Promise.all([
      this.prisma.employee.findUnique({
        where: { id: user.employeeId },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
          title: true,
          workMode: true,
          shift: true,
          location: true,
          availabilityPercentage: true,
          hireDate: true,
          skills: {
            select: {
              proficiencyLevel: true,
              yearsOfExperience: true,
              skill: { select: { id: true, name: true } },
            },
          },
          certifications: {
            select: {
              id: true,
              name: true,
              expiryDate: true,
              status: true,
            },
            orderBy: { expiryDate: 'asc' },
          },
        },
      }),
      this.prisma.allocation.findMany({
        where: {
          employeeId: user.employeeId,
          status: { in: [...ACTIVE_ALLOCATION_STATUSES] },
        },
        select: {
          id: true,
          resourceRequestId: true,
          allocationPercentage: true,
          startDate: true,
          endDate: true,
          status: true,
          resourceRequest: {
            select: {
              id: true,
              title: true,
              project: { select: { id: true, name: true, customer: true } },
            },
          },
        },
        orderBy: [{ startDate: 'asc' }, { id: 'asc' }],
      }),
      opportunitiesAuthorized
        ? this.prisma.resourceRequest.findMany({
            where: {
              status: 'APPROVED',
              dateRangeStart: { lte: window.to },
              dateRangeEnd: { gte: window.from },
            },
            select: {
              id: true,
              title: true,
              dateRangeStart: true,
              dateRangeEnd: true,
              allocationPercentage: true,
              project: { select: { id: true, name: true } },
              resourceRequestSkills: {
                select: {
                  mandatory: true,
                  minimumProficiency: true,
                  skill: { select: { id: true, name: true } },
                },
              },
            },
            orderBy: [{ priority: 'asc' }, { createdAt: 'desc' }],
            take: 50,
          })
        : Promise.resolve([]),
    ]);

    if (!employee) {
      throw new ForbiddenException(
        'The authenticated employee profile could not be found',
      );
    }

    const now = new Date();
    const currentAllocations = allocations.filter(
      (allocation) =>
        new Date(allocation.startDate) <= now &&
        (!allocation.endDate || new Date(allocation.endDate) >= now),
    );
    const futureAllocations = allocations.filter(
      (allocation) => new Date(allocation.startDate) > now,
    );
    const currentAllocatedPercentage = currentAllocations.reduce(
      (total, allocation) => total + allocation.allocationPercentage,
      0,
    );
    const availableCapacity = Math.max(
      0,
      this.clampCapacity(employee.availabilityPercentage) -
        currentAllocatedPercentage,
    );

    const profileCompleteness = computeProfileCompleteness(employee);
    const certificationAlerts = employee.certifications
      .filter(
        (certification) => new Date(certification.expiryDate) <= window.to,
      )
      .map((certification) => ({
        id: certification.id,
        name: certification.name,
        expiryDate: new Date(certification.expiryDate).toISOString(),
        status: certification.status,
        expired: new Date(certification.expiryDate) < now,
      }));

    const employeeSkillMap = new Map(
      employee.skills.map((skill) => [skill.skill.id, skill]),
    );
    const opportunities = opportunitiesAuthorized
      ? requests
          .filter((request) =>
            request.resourceRequestSkills
              .filter((requirement) => requirement.mandatory)
              .every(
                (requirement) =>
                  (employeeSkillMap.get(requirement.skill.id)?.proficiencyLevel ??
                    0) >= requirement.minimumProficiency,
              ),
          )
          .slice(0, 10)
          .map((request) => ({
            id: request.id,
            title: request.title,
            projectName: request.project.name,
            dateRangeStart: new Date(request.dateRangeStart).toISOString(),
            dateRangeEnd: new Date(request.dateRangeEnd).toISOString(),
            allocationPercentage: request.allocationPercentage,
          }))
      : [];

    return {
      period: { from: window.fromIso, to: window.toIso },
      profile: {
        ...profileCompleteness,
        skills: employee.skills.map((skill) => ({
          id: skill.skill.id,
          name: skill.skill.name,
          proficiencyLevel: skill.proficiencyLevel,
          yearsOfExperience: skill.yearsOfExperience,
        })),
      },
      allocations: {
        current: currentAllocations.map((allocation) =>
          this.serializeEmployeeAllocation(allocation),
        ),
        future: futureAllocations.map((allocation) =>
          this.serializeEmployeeAllocation(allocation),
        ),
        availableCapacity,
        currentAllocatedPercentage,
        capacityConflict: currentAllocatedPercentage > 100,
      },
      certificationAlerts,
      opportunities: {
        authorized: opportunitiesAuthorized,
        items: opportunities,
      },
      assumptions: [
        'Available capacity is profile availability minus allocations active now, floored at zero.',
        'Profile completion uses ten persisted fields: eight core fields plus at least one skill and one certification.',
        'Certification alerts include certifications expiring on or before the reporting-period end.',
        'Opportunities are shown only with requests.read and allocations.read permissions and expose only matching approved-request summaries.',
      ],
    };
  }

  private resolveWindow(query: DashboardQueryDto): DateWindow {
    const now = new Date();
    const defaultFrom = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
    );
    const defaultTo = new Date(
      Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth() + 2,
        0,
        23,
        59,
        59,
        999,
      ),
    );
    const from = query.from ? new Date(query.from) : defaultFrom;
    const to = query.to ? new Date(query.to) : defaultTo;

    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      throw new BadRequestException('from and to must be valid ISO dates');
    }
    if (from > to) {
      throw new BadRequestException('from must be before or equal to to');
    }
    if (to.getTime() - from.getTime() > 366 * DAY_MS) {
      throw new BadRequestException(
        'Dashboard reporting ranges cannot exceed 366 days',
      );
    }

    return {
      from,
      to,
      fromIso: from.toISOString(),
      toIso: to.toISOString(),
    };
  }

  private buildPendingApprovals(
    requests: any[],
    approvalHistories: Array<{
      id: string;
      resourceRequestId: string;
      createdAt: Date;
    }>,
  ) {
    const submitByRequest = new Map<string, Date>();
    for (const history of approvalHistories) {
      const current = submitByRequest.get(history.resourceRequestId);
      if (!current || history.createdAt < current) {
        submitByRequest.set(history.resourceRequestId, history.createdAt);
      }
    }

    const pending = requests
      .filter((request) => request.status === 'SUBMITTED')
      .map((request) => {
        const submittedAt = submitByRequest.get(request.id);
        const ageDays = submittedAt
          ? Math.max(0, Math.floor((Date.now() - submittedAt.getTime()) / DAY_MS))
          : null;
        return {
          requestId: request.id,
          title: request.title,
          projectName: request.project.name,
          priority: request.priority,
          submittedAt: submittedAt?.toISOString() ?? null,
          ageDays,
        };
      })
      .sort(
        (left, right) =>
          (right.ageDays ?? -1) - (left.ageDays ?? -1) ||
          right.priority - left.priority ||
          left.requestId.localeCompare(right.requestId),
      );

    return {
      total: pending.length,
      averageAgeDays: pending.length
        ? this.round(
            pending.reduce((total, request) => total + (request.ageDays ?? 0), 0) /
              pending.length,
            1,
          )
        : 0,
      items: pending,
    };
  }

  private buildFulfillmentRisk(requests: any[]) {
    const now = Date.now();
    const horizon = now + 7 * DAY_MS;
    const atRisk = requests
      .filter(
        (request) =>
          !TERMINAL_REQUEST_STATUSES.has(request.status) &&
          request.expectedFulfillmentDate &&
          request.expectedFulfillmentDate.getTime() <= horizon,
      )
      .map((request) => ({
        requestId: request.id,
        title: request.title,
        projectName: request.project.name,
        status: request.status,
        priority: request.priority,
        expectedFulfillmentDate:
          request.expectedFulfillmentDate.toISOString(),
        overdue: request.expectedFulfillmentDate.getTime() < now,
      }))
      .sort(
        (left, right) =>
          left.expectedFulfillmentDate.localeCompare(
            right.expectedFulfillmentDate,
          ) || right.priority - left.priority,
      );

    return {
      total: atRisk.length,
      overdue: atRisk.filter((request) => request.overdue).length,
      items: atRisk,
    };
  }

  private buildUpcomingAvailability(
    window: DateWindow,
    employees: any[],
    allocationsByEmployee: Map<string, any[]>,
  ) {
    const results: any[] = [];
    for (const employee of employees) {
      const employeeAllocations = allocationsByEmployee.get(employee.id) ?? [];
      const endingAllocations = employeeAllocations.filter(
        (allocation) =>
          allocation.endDate &&
          allocation.endDate >= window.from &&
          allocation.endDate <= window.to,
      );
      if (!endingAllocations.length) continue;

      const latestEnd = endingAllocations.reduce(
        (latest, allocation) =>
          !latest || allocation.endDate > latest ? allocation.endDate : latest,
        null as Date | null,
      );
      if (!latestEnd) continue;

      const afterEndTotal = this.sumAllocationsAtDate(
        employeeAllocations,
        new Date(latestEnd.getTime() + DAY_MS),
      );
      const capacity = this.clampCapacity(employee.availabilityPercentage);
      const availableCapacity = Math.max(0, capacity - afterEndTotal);
      if (availableCapacity <= 0) continue;

      results.push({
        employeeId: employee.id,
        employeeName: this.employeeName(employee),
        title: employee.title,
        availableFrom: latestEnd.toISOString(),
        availableCapacity,
      });
    }

    return results.sort(
      (left, right) =>
        left.availableFrom.localeCompare(right.availableFrom) ||
        left.employeeName.localeCompare(right.employeeName),
    );
  }

  private buildUtilizationTrend(
    window: DateWindow,
    employees: any[],
    allocationsByEmployee: Map<string, any[]>,
  ) {
    const months = this.getMonthWindows(window.from, 0, window.to);
    return months.map((month) => {
      const eligibleEmployees = employees.filter(
        (employee) =>
          !employee.hireDate || new Date(employee.hireDate) <= month.end,
      );
      const capacity = eligibleEmployees.reduce(
        (total, employee) =>
          total + this.clampCapacity(employee.availabilityPercentage),
        0,
      );
      const allocated = eligibleEmployees.reduce((total, employee) => {
        const employeeTotal = this.sumAllocationsAtDate(
          allocationsByEmployee.get(employee.id) ?? [],
          month.end,
        );
        return (
          total +
          Math.min(
            this.clampCapacity(employee.availabilityPercentage),
            employeeTotal,
          )
        );
      }, 0);
      return {
        name: month.start.toLocaleString('en-US', {
          month: 'short',
          year: '2-digit',
          timeZone: 'UTC',
        }),
        utilization: capacity
          ? this.round((allocated / capacity) * 100, 1)
          : 0,
      };
    });
  }

  private findCapacityConflicts(
    allocations: any[],
    employeeById: Map<string, any>,
  ) {
    const conflicts: any[] = [];
    for (const [employeeId, employeeAllocations] of this.groupBy(
      allocations,
      (allocation) => allocation.employeeId,
    )) {
      const events = employeeAllocations.flatMap((allocation) => {
        const start = new Date(allocation.startDate);
        const end = allocation.endDate
          ? new Date(allocation.endDate)
          : null;
        return [
          { date: start, delta: allocation.allocationPercentage },
          ...(end
            ? [
                {
                  date: new Date(end.getTime() + DAY_MS),
                  delta: -allocation.allocationPercentage,
                },
              ]
            : []),
        ];
      });
      events.sort(
        (left, right) => left.date.getTime() - right.date.getTime(),
      );

      let activeTotal = 0;
      let previousDate = events[0]?.date ?? null;
      for (const event of events) {
        if (previousDate && event.date > previousDate && activeTotal > 100) {
          conflicts.push({
            employeeId,
            employeeName: this.employeeName(employeeById.get(employeeId)),
            title: employeeById.get(employeeId)?.title ?? null,
            allocatedPercentage: this.round(activeTotal, 1),
            from: previousDate.toISOString(),
            to: new Date(event.date.getTime() - DAY_MS).toISOString(),
          });
        }
        activeTotal += event.delta;
        previousDate = event.date;
      }
    }

    return conflicts.sort(
      (left, right) =>
        right.allocatedPercentage - left.allocatedPercentage ||
        left.employeeName.localeCompare(right.employeeName),
    );
  }

  private sumAllocationsAtDate(
    allocations: Array<{
      allocationPercentage: number;
      startDate: Date;
      endDate: Date | null;
    }>,
    date: Date,
  ) {
    return allocations
      .filter(
        (allocation) =>
          new Date(allocation.startDate) <= date &&
          (!allocation.endDate || new Date(allocation.endDate) >= date),
      )
      .reduce(
        (total, allocation) => total + allocation.allocationPercentage,
        0,
      );
  }

  private serializeEmployeeAllocation(allocation: any) {
    return {
      id: allocation.id,
      resourceRequestId: allocation.resourceRequestId,
      title: allocation.resourceRequest?.title ?? 'Unassigned allocation',
      projectId: allocation.resourceRequest?.project.id ?? null,
      projectName: allocation.resourceRequest?.project.name ?? 'Unassigned',
      customer: allocation.resourceRequest?.project.customer ?? null,
      allocationPercentage: allocation.allocationPercentage,
      startDate: new Date(allocation.startDate).toISOString(),
      endDate: allocation.endDate
        ? new Date(allocation.endDate).toISOString()
        : null,
      status: allocation.status,
    };
  }

  private groupBy<T>(
    values: T[],
    keySelector: (value: T) => string,
  ): Map<string, T[]> {
    const result = new Map<string, T[]>();
    for (const value of values) {
      const key = keySelector(value);
      const existing = result.get(key) ?? [];
      existing.push(value);
      result.set(key, existing);
    }
    return result;
  }

  private groupCount<T>(
    values: T[],
    keySelector: (value: T) => string,
  ) {
    const counts = new Map<string, number>();
    for (const value of values) {
      const key = keySelector(value);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts.entries()]
      .map(([status, count]) => ({ status, count }))
      .sort((left, right) => left.status.localeCompare(right.status));
  }

  private employeeName(
    employee?: { firstName: string; lastName: string },
  ): string {
    return employee
      ? `${employee.firstName} ${employee.lastName}`
      : 'Unknown employee';
  }

  private clampCapacity(value: number) {
    return Math.min(100, Math.max(0, value || 0));
  }

  private round(value: number, digits: number) {
    const multiplier = 10 ** digits;
    return Math.round(value * multiplier) / multiplier;
  }

  private getMonthWindows(
    referenceDate: Date,
    count: number,
    maximumDate?: Date,
  ) {
    const months: Array<{
      label: string;
      start: Date;
      end: Date;
    }> = [];
    const lastMonth = maximumDate
      ? new Date(
          Date.UTC(
            maximumDate.getUTCFullYear(),
            maximumDate.getUTCMonth(),
            1,
          ),
        )
      : new Date(
          Date.UTC(
            referenceDate.getUTCFullYear(),
            referenceDate.getUTCMonth() + count - 1,
            1,
          ),
        );

    let cursor = new Date(
      Date.UTC(referenceDate.getUTCFullYear(), referenceDate.getUTCMonth(), 1),
    );
    while (cursor <= lastMonth) {
      const end = new Date(
        Date.UTC(
          cursor.getUTCFullYear(),
          cursor.getUTCMonth() + 1,
          0,
          23,
          59,
          59,
          999,
        ),
      );
      months.push({
        label: cursor.toLocaleString('en-US', {
          month: 'short',
          timeZone: 'UTC',
        }),
        start: cursor,
        end,
      });
      cursor = new Date(
        Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1),
      );
    }
    return months;
  }
}
