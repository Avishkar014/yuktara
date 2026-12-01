import 'reflect-metadata';

jest.mock('@nestjs/common', () => ({
  ForbiddenException: class ForbiddenException extends Error {},
  Inject: () => () => undefined,
  Injectable: () => (target: any) => target,
  NotFoundException: class NotFoundException extends Error {},
}));

jest.mock('../prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

import { ForbiddenException } from '@nestjs/common';
import { EmployeesService } from './employees.service';
import { PrismaService } from '../prisma/prisma.service';

describe('EmployeesService visibility', () => {
  const prisma = {
    employee: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  let service: EmployeesService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation((operations) =>
      Promise.all(operations),
    );
    prisma.employee.findMany.mockResolvedValue([]);
    prisma.employee.count.mockResolvedValue(0);
    service = new EmployeesService(prisma as unknown as PrismaService);
  });

  it('restricts employee directory results to the linked employee profile', async () => {
    await service.listEmployees(1, 10, undefined, undefined, {
      employeeId: 'employee-own',
      canReadAll: false,
    });

    expect(prisma.employee.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'employee-own' }),
      }),
    );
  });

  it('rejects access to another employee profile', async () => {
    await expect(
      service.getEmployeeById('employee-other', {
        employeeId: 'employee-own',
        canReadAll: false,
      }),
    ).rejects.toThrow(ForbiddenException);
  });
});
