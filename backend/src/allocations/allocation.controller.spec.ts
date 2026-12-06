import 'reflect-metadata';

jest.mock('@nestjs/common', () => ({
  Injectable: () => (target: any) => target,
  Body: () => () => undefined,
  Controller: () => (target: any) => target,
  Delete: () => () => undefined,
  Get: () => () => undefined,
  Param: () => () => undefined,
  Patch: () => () => undefined,
  Post: () => () => undefined,
  Put: () => () => undefined,
  Query: () => () => undefined,
  createParamDecorator: () => () => () => undefined,
  SetMetadata: () => () => undefined,
}));

jest.mock('./allocation.service', () => ({
  AllocationService: class AllocationService {},
}));

import { AllocationController } from './allocation.controller';
import { AllocationService } from './allocation.service';

describe('AllocationController', () => {
  const service = {
    createAllocation: jest.fn(),
    updateAllocation: jest.fn(),
    updateAllocationStatus: jest.fn(),
    cancelAllocation: jest.fn(),
    findCandidates: jest.fn(),
  };
  const matchingService = { findCandidates: jest.fn() };
  const autoAllocationService = {
    generateRecommendations: jest.fn(),
    confirm: jest.fn(),
    listDecisions: jest.fn(),
  };
  const controller = new AllocationController(
    service as unknown as AllocationService,
    matchingService as any,
    autoAllocationService as any,
  );
  const actor = {
    id: 'authenticated-user-1',
    email: 'manager@example.com',
    displayName: 'Resource Manager',
    employeeId: null,
    roles: ['RESOURCE_MANAGER'],
    permissions: ['allocations.manage'],
  };

  beforeEach(() => jest.clearAllMocks());

  it('uses the authenticated user id instead of a body actorId', async () => {
    const dto = {
      employeeId: 'employee-1',
      projectId: 'project-1',
      resourceRequestId: 'request-1',
      startDate: new Date('2026-12-01'),
      endDate: new Date('2026-12-31'),
      allocationPercentage: 50,
    };
    service.createAllocation.mockResolvedValue({ id: 'allocation-1' });

    await controller.createAllocation(dto, actor);

    expect(service.createAllocation).toHaveBeenCalledWith(
      dto,
      'authenticated-user-1',
    );
  });
});
