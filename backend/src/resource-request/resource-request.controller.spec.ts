import 'reflect-metadata';

jest.mock('@nestjs/common', () => ({
  Body: () => () => undefined,
  Controller: () => (target: any) => target,
  DefaultValuePipe: class DefaultValuePipe {
    constructor(private readonly defaultValue: unknown) {}
    transform(value: unknown) {
      return value ?? this.defaultValue;
    }
  },
  Delete: () => () => undefined,
  Get: () => () => undefined,
  Param: () => () => undefined,
  ParseIntPipe: class ParseIntPipe {
    transform(value: string) {
      return Number.parseInt(value, 10);
    }
  },
  Patch: () => () => undefined,
  Post: () => () => undefined,
  Put: () => () => undefined,
  Query: () => () => undefined,
  SetMetadata: () => () => undefined,
  createParamDecorator: () => () => () => undefined,
}));

jest.mock('./resource-request.service', () => ({
  ResourceRequestService: class ResourceRequestService {},
}));

import { AuthenticatedUser } from '../auth/auth.types';
import { ResourceRequestController } from './resource-request.controller';
import { ResourceRequestService } from './resource-request.service';

describe('ResourceRequestController', () => {
  const service = {
    createResourceRequest: jest.fn(),
    listResourceRequests: jest.fn(),
  };
  const controller = new ResourceRequestController(
    service as unknown as ResourceRequestService,
  );
  const actor: AuthenticatedUser = {
    id: 'authenticated-requester-1',
    email: 'project.manager@example.test',
    displayName: 'Project Manager',
    employeeId: null,
    roles: ['PROJECT_MANAGER'],
    permissions: ['requests.manage'],
  };

  beforeEach(() => jest.clearAllMocks());

  it('creates a resource request with the authenticated requester id', async () => {
    const body = {
      title: 'Backend developer',
      projectId: 'project-1',
      headcount: 2,
      allocationPercentage: 50,
      dateRangeStart: new Date('2026-12-01'),
      dateRangeEnd: new Date('2026-12-31'),
      workMode: 'HYBRID',
      shift: 'MORNING',
      location: 'Pune',
      status: 'DRAFT',
      priority: 5,
    } as any;
    service.createResourceRequest.mockResolvedValue({ id: 'request-1' });

    await controller.createResourceRequest(body, actor);

    expect(service.createResourceRequest).toHaveBeenCalledWith(
      body,
      'authenticated-requester-1',
    );
  });

  it('passes validated pagination and supported filters to the service', async () => {
    const query = {
      page: 2,
      limit: 50,
      projectId: 'project-1',
      status: 'APPROVED',
    } as any;
    service.listResourceRequests.mockResolvedValue({ data: [] });

    await controller.listResourceRequests(query, actor);

    expect(service.listResourceRequests).toHaveBeenCalledWith(
      2,
      50,
      'project-1',
      'APPROVED',
      {
        requesterId: actor.id,
        canReadAll: true,
      },
    );
  });
});
