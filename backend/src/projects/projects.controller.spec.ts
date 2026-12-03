import 'reflect-metadata';

jest.mock('@nestjs/common', () => {
  const classDecorator = () => (target: unknown) => target;
  const methodDecorator = () => () => undefined;
  const parameterDecorator = () => () => undefined;
  return {
    Controller: classDecorator,
    Get: methodDecorator,
    Post: methodDecorator,
    Put: methodDecorator,
    Body: parameterDecorator,
    Param: parameterDecorator,
    Query: parameterDecorator,
    SetMetadata: (key: string, value: unknown) =>
      (_target: unknown, _propertyKey: string, descriptor: PropertyDescriptor) =>
        Reflect.defineMetadata(key, value, descriptor.value),
    Injectable: classDecorator,
  };
});

jest.mock('./projects.service', () => ({
  ProjectsService: class ProjectsService {},
}));

import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';
import { REQUIRED_PERMISSIONS_KEY } from '../auth/require-permissions.decorator';

describe('ProjectsController permissions', () => {
  const controller = new ProjectsController({} as ProjectsService);

  it('requires projects.read for listing and retrieving projects', () => {
    expect(
      Reflect.getMetadata(REQUIRED_PERMISSIONS_KEY, controller.listProjects),
    ).toEqual(['projects.read']);
    expect(
      Reflect.getMetadata(REQUIRED_PERMISSIONS_KEY, controller.getProject),
    ).toEqual(['projects.read']);
  });

  it('requires projects.manage for creating and updating projects', () => {
    expect(
      Reflect.getMetadata(REQUIRED_PERMISSIONS_KEY, controller.createProject),
    ).toEqual(['projects.manage']);
    expect(
      Reflect.getMetadata(REQUIRED_PERMISSIONS_KEY, controller.updateProject),
    ).toEqual(['projects.manage']);
  });
});
