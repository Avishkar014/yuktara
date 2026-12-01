jest.mock('@nestjs/common', () => ({
  Injectable: () => (target: any) => target,
}));

jest.mock('../prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

import { AnalyticsService } from './analytics.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AnalyticsService', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-11-30T00:00:00.000Z'));
  });

  afterEach(() => jest.useRealTimers());

  it('calculates utilization and operational metrics from database records', async () => {
    const prisma = {
      employee: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'employee-1', availabilityPercentage: 100 },
        ]),
      },
      project: {
        count: jest.fn().mockResolvedValue(1),
      },
      resourceRequest: {
        count: jest.fn().mockResolvedValue(2),
      },
      allocation: {
        findMany: jest.fn().mockResolvedValue([
          {
            startDate: new Date('2026-12-01T00:00:00.000Z'),
            endDate: new Date('2027-02-28T00:00:00.000Z'),
            allocationPercentage: 60,
          },
        ]),
      },
    };
    const service = new AnalyticsService(prisma as unknown as PrismaService);

    const result = await service.getMonthlyUtilization();

    expect(result.data).toHaveLength(6);
    expect(result.data[0]).toEqual({ name: 'Nov', utilization: 0 });
    expect(result.data[1]).toEqual({ name: 'Dec', utilization: 60 });
    expect(result.metrics).toEqual({
      averageUtilization: 30,
      activeProjects: 1,
      pendingRequests: 2,
      availableWorkforce: 1,
    });
  });
});
