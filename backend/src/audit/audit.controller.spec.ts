import 'reflect-metadata';

// Mirror the metadata keys/enums Nest uses, without importing the ESM build.
const METHOD_METADATA = 'method';
const PATH_METADATA = 'path';
const RequestMethod = { GET: 0, POST: 1, PUT: 2, DELETE: 3, PATCH: 4 };

jest.mock('@nestjs/common', () => {
  const route =
    (method: number) =>
    (path?: string) =>
    (target: any, key?: string, descriptor?: PropertyDescriptor) => {
      if (key && descriptor) {
        Reflect.defineMetadata('path', path ?? '/', descriptor.value);
        Reflect.defineMetadata('method', method, descriptor.value);
      }
    };
  return {
    Controller: (path?: string) => (target: any) => {
      Reflect.defineMetadata('path', path ?? '/', target);
      return target;
    },
    Get: route(0),
    Post: route(1),
    Put: route(2),
    Delete: route(3),
    Patch: route(4),
    Body: () => () => undefined,
    Param: () => () => undefined,
    Query: () => () => undefined,
    Injectable: () => (target: any) => target,
    SetMetadata:
      (key: string, value: unknown) =>
      (target: any, _propertyKey?: string, descriptor?: PropertyDescriptor) => {
        Reflect.defineMetadata(key, value, descriptor?.value ?? target);
      },
    createParamDecorator: () => () => () => undefined,
    BadRequestException: class BadRequestException extends Error {},
    ForbiddenException: class ForbiddenException extends Error {},
    NotFoundException: class NotFoundException extends Error {},
  };
});

jest.mock('../prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

import { REQUIRED_PERMISSIONS_KEY } from '../auth/require-permissions.decorator';
import { AuditController } from './audit.controller';
import { AuditService } from './audit.service';

describe('AuditController', () => {
  const service = {
    listAuditLogs: jest.fn(),
    getAuditLog: jest.fn(),
    listRetentionPolicies: jest.fn(),
    upsertRetentionPolicy: jest.fn(),
  };
  const controller = new AuditController(service as unknown as AuditService);

  beforeEach(() => jest.clearAllMocks());

  it('requires audit.read on every endpoint', () => {
    for (const method of [
      'listAuditLogs',
      'getAuditLog',
      'listRetentionPolicies',
      'upsertRetentionPolicy',
    ]) {
      const permissions = Reflect.getMetadata(
        REQUIRED_PERMISSIONS_KEY,
        (AuditController.prototype as any)[method],
      );
      expect(permissions).toEqual(['audit.read']);
    }
  });

  it('exposes no update or delete routes for audit records', () => {
    const prototypeMethods = Object.getOwnPropertyNames(
      AuditController.prototype,
    ).filter((name) => name !== 'constructor');

    const httpMethods = prototypeMethods.map((name) =>
      Reflect.getMetadata(
        METHOD_METADATA,
        (AuditController.prototype as any)[name],
      ),
    );

    // Only GET routes plus the admin-only PUT for retention configuration.
    expect(httpMethods).not.toContain(RequestMethod.DELETE);
    expect(httpMethods).not.toContain(RequestMethod.PATCH);
    const putPaths = prototypeMethods
      .filter(
        (name) =>
          Reflect.getMetadata(
            METHOD_METADATA,
            (AuditController.prototype as any)[name],
          ) === RequestMethod.PUT,
      )
      .map((name) =>
        Reflect.getMetadata(
          PATH_METADATA,
          (AuditController.prototype as any)[name],
        ),
      );
    expect(putPaths).toEqual(['retention-policies/:entityType']);
  });

  it('passes the authenticated user to retention configuration', async () => {
    const actor = {
      id: 'admin-1',
      email: 'admin@example.test',
      displayName: 'Admin',
      employeeId: null,
      roles: ['ADMIN'],
      permissions: ['audit.read'],
    };
    const dto = { retentionDays: 365, reason: 'Approved by compliance review' };
    service.upsertRetentionPolicy.mockResolvedValue({});

    await controller.upsertRetentionPolicy('ALLOCATION', dto as any, actor);

    expect(service.upsertRetentionPolicy).toHaveBeenCalledWith(
      'ALLOCATION',
      dto,
      actor,
    );
  });
});
