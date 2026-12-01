import 'reflect-metadata';

jest.mock('@nestjs/common', () => {
  class BadRequestException extends Error {}
  class ForbiddenException extends Error {}
  class InternalServerErrorException extends Error {}
  const classDecorator = () => (target: unknown) => target;
  const methodDecorator = () => () => undefined;
  const parameterDecorator = () => () => undefined;
  return {
    BadRequestException,
    ForbiddenException,
    InternalServerErrorException,
    Controller: classDecorator,
    Get: methodDecorator,
    Post: methodDecorator,
    Put: methodDecorator,
    Patch: methodDecorator,
    Delete: methodDecorator,
    Body: parameterDecorator,
    Param: parameterDecorator,
    Query: parameterDecorator,
    DefaultValuePipe: class {},
    ParseIntPipe: class {},
    UploadedFile: parameterDecorator,
    UseInterceptors: methodDecorator,
    Res: parameterDecorator,
    createParamDecorator: () => parameterDecorator,
    SetMetadata: (key: string, value: unknown) =>
      (_target: unknown, _propertyKey: string, descriptor: PropertyDescriptor) =>
        Reflect.defineMetadata(key, value, descriptor.value),
    Injectable: classDecorator,
  };
});

jest.mock('@nestjs/platform-express', () => ({
  FileInterceptor: () => () => undefined,
}));

jest.mock('@nestjs/core', () => ({
  Reflector: class Reflector {
    getAllAndOverride(key: string, targets: unknown[]) {
      for (const target of targets) {
        const value = Reflect.getMetadata(key, target as object);
        if (value !== undefined) return value;
      }
      return undefined;
    }
  },
}));

jest.mock('./employees.service', () => ({
  EmployeesService: class EmployeesService {},
}));

jest.mock('./bulk-import/bulk-import.service', () => ({
  BulkImportService: class BulkImportService {},
}));

import {
  BadRequestException,
  ForbiddenException,
  InternalServerErrorException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { EmployeesController } from './employees.controller';
import { EmployeesService } from './employees.service';
import { BulkImportService } from './bulk-import/bulk-import.service';
import { AuthenticatedUser } from '../auth/auth.types';
import { PermissionsGuard } from '../auth/permissions.guard';
import { REQUIRED_PERMISSIONS_KEY } from '../auth/require-permissions.decorator';

const actor: AuthenticatedUser = {
  id: 'trusted-user-id',
  email: 'admin@example.test',
  displayName: 'Trusted Admin',
  employeeId: null,
  roles: ['ADMIN'],
  permissions: ['employees.manage'],
};

const file = {
  originalname: 'employees.csv',
  mimetype: 'text/csv',
  size: 10,
  buffer: Buffer.from('employeeNumber\nE1\n'),
};

describe('EmployeesController bulk-import API', () => {
  let controller: EmployeesController;
  let bulkImportService: jest.Mocked<
    Pick<BulkImportService, 'validate' | 'process' | 'buildTemplateCsv' | 'buildReportCsv'>
  >;

  beforeEach(() => {
    bulkImportService = {
      validate: jest.fn(),
      process: jest.fn(),
      buildTemplateCsv: jest.fn().mockReturnValue('employeeNumber\n'),
      buildReportCsv: jest.fn().mockReturnValue('row,status\n1,PROCESSED\n'),
    };
    controller = new EmployeesController(
      {} as EmployeesService,
      bulkImportService as unknown as BulkImportService,
    );
  });

  it('requires employees.manage for every bulk-import endpoint', () => {
    for (const handler of [
      controller.previewBulkImport,
      controller.processBulkImport,
      controller.downloadBulkImportTemplate,
    ]) {
      expect(
        Reflect.getMetadata(REQUIRED_PERMISSIONS_KEY, handler),
      ).toEqual(['employees.manage']);
    }
  });

  it('allows the authorized principal and rejects an unauthorized principal', () => {
    const guard = new PermissionsGuard(new Reflector());
    const context = (user: unknown) =>
      ({
        getHandler: () => controller.previewBulkImport,
        getClass: () => EmployeesController,
        switchToHttp: () => ({ getRequest: () => ({ user }) }),
      }) as any;

    expect(guard.canActivate(context(actor))).toBe(true);
    expect(() =>
      guard.canActivate(context({ ...actor, permissions: ['employees.read.all'] })),
    ).toThrow(ForbiddenException);
  });

  it('previews without writing and forwards only the explicit allowExisting option', async () => {
    const validation = { totalRows: 1, validRows: 1, invalidRows: 0, results: [] };
    bulkImportService.validate.mockResolvedValue(validation as any);

    await expect(
      controller.previewBulkImport(file, { allowExisting: true }),
    ).resolves.toBe(validation);

    expect(bulkImportService.validate).toHaveBeenCalledWith(file, true);
    expect(bulkImportService.process).not.toHaveBeenCalled();
  });

  it('processes with the authenticated actor, never an actor supplied in the body', async () => {
    const report = {
      fileName: 'employees.csv',
      totalRows: 1,
      validRows: 1,
      invalidRows: 0,
      processedRows: 1,
      failedProcessingRows: 0,
      employeesCreated: 1,
      employeesExtended: 0,
      skillsAdded: 0,
      certificationsAdded: 0,
      rows: [],
    };
    bulkImportService.process.mockResolvedValue(report);

    await expect(
      controller.processBulkImport(
        file,
        { allowExisting: true, actor: { id: 'untrusted' } } as any,
        actor,
      ),
    ).resolves.toBe(report);

    expect(bulkImportService.process).toHaveBeenCalledWith(file, true, actor);
  });

  it('returns a CSV report only on an explicit request', async () => {
    const report = { rows: [] } as any;
    const response = { setHeader: jest.fn() };
    bulkImportService.process.mockResolvedValue(report);

    await expect(
      controller.processBulkImport(file, {}, actor, 'csv', response),
    ).resolves.toBe('row,status\n1,PROCESSED\n');

    expect(bulkImportService.buildReportCsv).toHaveBeenCalledWith(report);
    expect(response.setHeader).toHaveBeenCalledWith(
      'Content-Disposition',
      'attachment; filename="bulk-import-report.csv"',
    );
  });

  it('rejects unsupported report formats', async () => {
    await expect(
      controller.processBulkImport(file, {}, actor, 'xlsx'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(bulkImportService.process).not.toHaveBeenCalled();
  });

  it('does not expose unexpected service or database errors', async () => {
    bulkImportService.process.mockRejectedValue(
      new Error('database password or SQL details'),
    );

    await expect(
      controller.processBulkImport(file, {}, actor),
    ).rejects.toBeInstanceOf(InternalServerErrorException);
  });

  it('downloads the CSV template with attachment headers', () => {
    const response = { setHeader: jest.fn() };

    expect(controller.downloadBulkImportTemplate(response)).toBe('employeeNumber\n');
    expect(response.setHeader).toHaveBeenCalledWith(
      'Content-Disposition',
      'attachment; filename="employee-bulk-import-template.csv"',
    );
  });

  it('uses a dedicated self-update permission and derives the profile owner from CurrentUser', async () => {
    expect(
      Reflect.getMetadata(
        REQUIRED_PERMISSIONS_KEY,
        controller.updateMyProfile,
      ),
    ).toEqual(['employees.update.own']);

    const updateOwnProfile = jest.fn().mockResolvedValue({ id: 'employee-1' });
    (controller as any).employeesService.updateOwnProfile = updateOwnProfile;
    await controller.updateMyProfile(
      { ...actor, employeeId: 'employee-1' },
      { location: 'London' } as any,
    );
    expect(updateOwnProfile).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'trusted-user-id', employeeId: 'employee-1' }),
      { location: 'London' },
    );
  });

  it('requires employees.manage for administrative activation and employees.update.own for self skill writes', () => {
    expect(
      Reflect.getMetadata(REQUIRED_PERMISSIONS_KEY, controller.activateEmployee),
    ).toEqual(['employees.manage']);
    expect(
      Reflect.getMetadata(REQUIRED_PERMISSIONS_KEY, controller.addMySkill),
    ).toEqual(['employees.update.own']);
    expect(
      Reflect.getMetadata(REQUIRED_PERMISSIONS_KEY, controller.addMyCertification),
    ).toEqual(['employees.update.own']);
  });
});
