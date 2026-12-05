
import type { PrismaService } from '../prisma/prisma.service';

// Mock NestJS ESM dependencies for this isolated unit test.
jest.mock('@nestjs/common', () => ({
  Injectable: () => (target: any) => target,
  NotFoundException: class NotFoundException extends Error {},
  BadRequestException: class BadRequestException extends Error {},
  ConflictException: class ConflictException extends Error {},
}));

jest.mock('../prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

import { AllocationService } from './allocation.service';

describe('AllocationService - Date Filtering', () => {
  let service: AllocationService;

  let prisma: {
    allocation: {
      findMany: jest.Mock;
      count: jest.Mock;
    };
    $transaction: jest.Mock;
  };

  beforeEach(() => {
    prisma = {
      allocation: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
      $transaction: jest.fn(async (operations) =>
        Promise.all(operations),
      ),
    };

    service = new AllocationService(
      prisma as unknown as PrismaService,
      {
        lockRequest: jest.fn(),
        reconcile: jest.fn(),
      } as any,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('includes open-ended allocations when startDate is provided', async () => {
    const startDate = '2027-01-01';

    await service.listAllocations({
      startDate: startDate as unknown as Date,
    });

    const expectedWhere = {
      AND: [
        {
          OR: [
            { endDate: null },
            { endDate: { gte: new Date(startDate) } },
          ],
        },
      ],
    };

    expect(prisma.allocation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expectedWhere,
      }),
    );

    expect(prisma.allocation.count).toHaveBeenCalledWith({
      where: expectedWhere,
    });
  });

  it('preserves endDate filtering when both dates are provided', async () => {
    await service.listAllocations({
      startDate: '2027-01-01' as unknown as Date,
      endDate: '2027-02-01' as unknown as Date,
    });

    expect(prisma.allocation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          AND: [
            {
              OR: [
                { endDate: null },
                { endDate: { gte: new Date('2027-01-01') } },
              ],
            },
            {
              startDate: {
                lte: new Date('2027-02-01'),
              },
            },
          ],
        },
      }),
    );
  });
});
