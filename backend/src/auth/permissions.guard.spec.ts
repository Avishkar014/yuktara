jest.mock('@nestjs/common', () => ({
  CanActivate: class CanActivate {},
  ExecutionContext: class ExecutionContext {},
  ForbiddenException: class ForbiddenException extends Error {},
  Injectable: () => (target: any) => target,
}));

jest.mock('@nestjs/core', () => ({
  Reflector: class Reflector {},
}));

import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionsGuard } from './permissions.guard';

describe('PermissionsGuard', () => {
  const reflector = {
    getAllAndOverride: jest.fn(),
  } as unknown as Reflector;
  const guard = new PermissionsGuard(reflector);

  const context = (permissions: string[], user: unknown) =>
    ({
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    }) as unknown as ExecutionContext;

  beforeEach(() => jest.clearAllMocks());

  it('allows a user with any required permission', () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue([
      'employees.read.all',
      'employees.read.own',
    ]);

    expect(
      guard.canActivate(
        context([], { permissions: ['employees.read.own'] }),
      ),
    ).toBe(true);
  });

  it('rejects a user without a required permission', () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue([
      'allocations.manage',
    ]);

    expect(() =>
      guard.canActivate(context([], { permissions: ['allocations.read'] })),
    ).toThrow(ForbiddenException);
  });

  it('rejects an unauthenticated request when permissions are required', () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(['users.manage']);

    expect(() => guard.canActivate(context([], undefined))).toThrow(
      ForbiddenException,
    );
  });
});
