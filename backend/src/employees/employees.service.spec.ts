import 'reflect-metadata';

jest.mock('@nestjs/common', () => ({
  BadRequestException: class BadRequestException extends Error {},
  ConflictException: class ConflictException extends Error {},
  ForbiddenException: class ForbiddenException extends Error {},
  Inject: () => () => undefined,
  Injectable: () => (target: any) => target,
  NotFoundException: class NotFoundException extends Error {},
}));

import { NotFoundException } from '@nestjs/common';
import { EmployeesService } from './employees.service';
import { PrismaService } from '../prisma/prisma.service';

describe('EmployeesService - Soft Delete & Status Filtering', () => {
  let service: EmployeesService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      employee: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      allocation: {
        count: jest.fn(),
      },
      auditLog: {
        create: jest.fn(),
      },
      $transaction: jest.fn(async (input: any) =>
        typeof input === 'function' ? input(prisma) : Promise.all(input),
      ),
    };
    service = new EmployeesService(prisma as PrismaService);
  });

  describe('softDeleteEmployee', () => {
    it('should successfully soft delete an employee', async () => {
      const mockEmployee = {
        id: 'emp-1',
        employeeNumber: 'E001',
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        status: 'ACTIVE',
        currentAllocationId: null,
      };

      (prisma.employee.findUnique as jest.Mock).mockResolvedValue(mockEmployee);
      (prisma.employee.update as jest.Mock).mockResolvedValue({
        ...mockEmployee,
        status: 'INACTIVE',
      });

      const result = await service.softDeleteEmployee('emp-1', true, {
        id: 'admin-user',
        displayName: 'Platform Admin',
      });

      expect(result.status).toBe('INACTIVE');
      expect(prisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          entityType: 'EMPLOYEE',
          entityId: 'emp-1',
          action: 'DEACTIVATE',
          actorId: 'admin-user',
          actorDisplayName: 'Platform Admin',
        }),
      });
      expect(prisma.employee.findUnique).toHaveBeenCalledWith({ where: { id: 'emp-1' } });
      expect(prisma.employee.update).toHaveBeenCalledWith({
        where: { id: 'emp-1' },
        data: { status: 'INACTIVE' },
      });
    });

    it('should throw NotFoundException if employee not found', async () => {
      (prisma.employee.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.softDeleteEmployee('nonexistent')).rejects.toThrow(NotFoundException);
      expect(prisma.employee.findUnique).toHaveBeenCalledWith({ where: { id: 'nonexistent' } });
    });

    it('should throw error if employee has currentAllocationId set', async () => {
      const mockEmployee = {
        id: 'emp-2',
        currentAllocationId: 'alloc-1',
        status: 'ACTIVE',
      };

      (prisma.employee.findUnique as jest.Mock).mockResolvedValue(mockEmployee);

      await expect(service.softDeleteEmployee('emp-2')).rejects.toThrow(
        'Cannot deactivate employee with a current allocation. Release or cancel the current allocation first.',
      );
      expect(prisma.employee.findUnique).toHaveBeenCalledWith({ where: { id: 'emp-2' } });
    });

    it('should throw error if employee has CONFIRMED allocation', async () => {
      const mockEmployee = {
        id: 'emp-3',
        currentAllocationId: null,
        status: 'ACTIVE',
      };

      (prisma.employee.findUnique as jest.Mock).mockResolvedValue(mockEmployee);
      (prisma.allocation.count as jest.Mock).mockResolvedValue(1);

      await expect(service.softDeleteEmployee('emp-3')).rejects.toThrow(
        'Cannot deactivate employee with CONFIRMED or PENDING allocations. Release or cancel allocations first.',
      );
      expect(prisma.allocation.count).toHaveBeenCalledWith({
        where: { employeeId: 'emp-3', status: { in: ['CONFIRMED', 'PENDING'] } },
      });
    });

    it('should throw error if employee has PENDING allocation', async () => {
      const mockEmployee = {
        id: 'emp-4',
        currentAllocationId: null,
        status: 'ACTIVE',
      };

      (prisma.employee.findUnique as jest.Mock).mockResolvedValue(mockEmployee);
      (prisma.allocation.count as jest.Mock).mockResolvedValue(1);

      await expect(service.softDeleteEmployee('emp-4')).rejects.toThrow(
        'Cannot deactivate employee with CONFIRMED or PENDING allocations. Release or cancel allocations first.',
      );
      expect(prisma.allocation.count).toHaveBeenCalledWith({
        where: { employeeId: 'emp-4', status: { in: ['CONFIRMED', 'PENDING'] } },
      });
    });

    it('should not check allocations when checkAllocations is false', async () => {
      const mockEmployee = {
        id: 'emp-5',
        currentAllocationId: 'alloc-1',
        status: 'ACTIVE',
      };

      (prisma.employee.findUnique as jest.Mock).mockResolvedValue(mockEmployee);

      await service.softDeleteEmployee('emp-5', false);

      expect(prisma.allocation.count).not.toHaveBeenCalled();
    });
  });
});
