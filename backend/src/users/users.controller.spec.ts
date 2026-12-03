import 'reflect-metadata';

jest.mock('@nestjs/common', () => ({
  Body: () => () => undefined,
  Controller: () => (target: any) => target,
  createParamDecorator: () => () => () => undefined,
  Get: () => () => undefined,
  Param: () => () => undefined,
  Post: () => () => undefined,
  Put: () => () => undefined,
  SetMetadata: (key: string, value: unknown) =>
    (_target: any, _propertyKey: string, descriptor: PropertyDescriptor) => {
      Reflect.defineMetadata(key, value, descriptor.value);
    },
}));

jest.mock('./users.service', () => ({
  UsersService: class UsersService {},
}));

import { REQUIRED_PERMISSIONS_KEY } from '../auth/require-permissions.decorator';
import { UsersController } from './users.controller';

describe('UsersController RBAC metadata', () => {
  it.each([
    ['listUsers', UsersController.prototype.listUsers],
    ['listRolesAndPermissions', UsersController.prototype.listRolesAndPermissions],
    ['updateRolePermissions', UsersController.prototype.updateRolePermissions],
    ['assignRoles', UsersController.prototype.assignRoles],
    ['activateUser', UsersController.prototype.activateUser],
    ['deactivateUser', UsersController.prototype.deactivateUser],
  ])('%s requires user administration permission', (_name, handler) => {
    expect(
      Reflect.getMetadata(REQUIRED_PERMISSIONS_KEY, handler),
    ).toEqual(['users.manage']);
  });
});
