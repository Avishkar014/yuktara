jest.mock('@nestjs/common', () => ({
  Injectable: () => (target: unknown) => target,
  Inject: () => () => undefined,
  BadRequestException: class BadRequestException extends Error {},
  ConflictException: class ConflictException extends Error {},
  ForbiddenException: class ForbiddenException extends Error {},
  NotFoundException: class NotFoundException extends Error {},
}));
jest.mock('../prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

import { EmployeeDocumentType } from '@prisma/client';
import { AuthenticatedUser } from '../auth/auth.types';
import {
  MAX_DOCUMENT_BYTES,
  type UploadedDocumentFile,
} from './employee-document-file';
import { EmployeeDocumentService } from './employee-document.service';

const employeeActor: AuthenticatedUser = {
  id: 'employee-user',
  email: 'employee@example.test',
  displayName: 'Employee',
  employeeId: 'employee-1',
  roles: ['EMPLOYEE'],
  permissions: ['employees.read.own', 'employees.update.own'],
};

const projectManagerActor: AuthenticatedUser = {
  id: 'pm-user',
  email: 'pm@example.test',
  displayName: 'Project Manager',
  employeeId: null,
  roles: ['PROJECT_MANAGER'],
  permissions: ['employees.read.all'],
};

const resourceManagerActor: AuthenticatedUser = {
  id: 'rm-user',
  email: 'rm@example.test',
  displayName: 'Resource Manager',
  employeeId: null,
  roles: ['RESOURCE_MANAGER'],
  permissions: ['employees.read.all', 'employees.manage'],
};

const learningActor: AuthenticatedUser = {
  id: 'ld-user',
  email: 'ld@example.test',
  displayName: 'Learning Manager',
  employeeId: 'employee-2',
  roles: ['LEARNING_AND_DEVELOPMENT'],
  permissions: ['employees.read.all'],
};

const pdfFile = (
  overrides: Partial<UploadedDocumentFile> = {},
): UploadedDocumentFile => ({
  originalname: 'resume.pdf',
  mimetype: 'application/pdf',
  size: 5,
  buffer: Buffer.from('%PDF-1.7\nvalid resume'),
  ...overrides,
});

const docxFile = (
  overrides: Partial<UploadedDocumentFile> = {},
): UploadedDocumentFile => ({
  originalname: 'resume.docx',
  mimetype:
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  size: 64,
  buffer: Buffer.concat([
    Buffer.from([0x50, 0x4b, 0x03, 0x04]),
    Buffer.from('[Content_Types].xml'),
    Buffer.from('word/document.xml'),
  ]),
  ...overrides,
});

const documentRecord = (overrides: Record<string, unknown> = {}) => ({
  id: 'document-1',
  employeeId: 'employee-1',
  originalFilename: 'resume.pdf',
  mimeType: 'application/pdf',
  fileSize: 5,
  storageKey: 'documents/key-1/resume.pdf',
  documentType: EmployeeDocumentType.RESUME,
  uploadedAt: new Date('2026-12-06T10:00:00.000Z'),
  createdAt: new Date('2026-12-06T10:00:00.000Z'),
  updatedAt: new Date('2026-12-06T10:00:00.000Z'),
  employee: { id: 'employee-1' },
  ...overrides,
});

const createHarness = (existing = documentRecord()) => {
  const tx = {
    employee: {
      findUnique: jest.fn().mockResolvedValue({ id: 'employee-1' }),
    },
    employeeDocument: {
      findUnique: jest.fn().mockResolvedValue(null),
      findFirst: jest.fn().mockResolvedValue(existing),
      findMany: jest.fn().mockResolvedValue([existing]),
      create: jest.fn().mockResolvedValue(existing),
      update: jest.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
        ...existing,
        ...data,
      })),
      delete: jest.fn().mockResolvedValue(existing),
    },
    auditLog: {
      create: jest.fn().mockResolvedValue({ id: 'audit-1' }),
    },
  };
  const prisma = {
    employee: {
      findUnique: jest.fn().mockResolvedValue({ id: 'employee-1' }),
    },
    employeeDocument: {
      findFirst: jest.fn().mockResolvedValue(existing),
      findMany: jest.fn().mockResolvedValue([existing]),
    },
    auditLog: {
      create: jest.fn().mockResolvedValue({ id: 'audit-1' }),
    },
    $transaction: jest.fn(
      async (callback: (client: typeof tx) => unknown) => callback(tx),
    ),
  };
  const storage = {
    put: jest.fn().mockResolvedValue(undefined),
    get: jest.fn().mockResolvedValue(Buffer.from('%PDF-1.7\nvalid resume')),
    delete: jest.fn().mockResolvedValue(undefined),
  };
  return {
    service: new EmployeeDocumentService(prisma as never, storage),
    prisma,
    tx,
    storage,
  };
};

describe('EmployeeDocumentService', () => {
  it('uploads a valid PDF and writes upload audit metadata without exposing storage keys', async () => {
    const { service, tx, storage } = createHarness();

    const result = await service.upload('employee-1', pdfFile(), employeeActor);

    expect(result.originalFilename).toBe('resume.pdf');
    expect(result).not.toHaveProperty('storageKey');
    expect(storage.put).toHaveBeenCalledTimes(1);
    expect(tx.employeeDocument.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          employeeId: 'employee-1',
          mimeType: 'application/pdf',
          documentType: EmployeeDocumentType.RESUME,
        }),
      }),
    );
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        entityType: 'EMPLOYEE_DOCUMENT',
        action: 'UPLOAD',
        afterValue: expect.not.stringContaining('storageKey'),
      }),
    });
  });

  it('uploads a valid DOCX resume', async () => {
    const { service, tx } = createHarness();

    await service.upload('employee-1', docxFile(), employeeActor);

    expect(tx.employeeDocument.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          mimeType:
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        }),
      }),
    );
  });

  it('rejects a spoofed MIME type and invalid file signature', async () => {
    const { service, storage } = createHarness();

    await expect(
      service.upload(
        'employee-1',
        pdfFile({
          mimetype:
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        }),
        employeeActor,
      ),
    ).rejects.toThrow('file signature must match');
    await expect(
      service.upload(
        'employee-1',
        pdfFile({ buffer: Buffer.from('not a resume') }),
        employeeActor,
      ),
    ).rejects.toThrow('does not match a valid PDF or DOCX');
    expect(storage.put).not.toHaveBeenCalled();
  });

  it('rejects files larger than 5 MB', async () => {
    const { service, storage } = createHarness();
    const oversized = pdfFile({ size: MAX_DOCUMENT_BYTES + 1 });

    await expect(
      service.upload('employee-1', oversized, employeeActor),
    ).rejects.toThrow('must not exceed 5 MB');
    expect(storage.put).not.toHaveBeenCalled();
  });

  it('prevents an employee from accessing another employee document', async () => {
    const { service } = createHarness();

    await expect(
      service.list('employee-2', employeeActor),
    ).rejects.toThrow('not authorized');
    await expect(
      service.upload('employee-2', pdfFile(), employeeActor),
    ).rejects.toThrow('not authorized');
  });

  it('allows a Project Manager to list and download but not mutate', async () => {
    const { service, storage } = createHarness();

    await expect(
      service.list('employee-1', projectManagerActor),
    ).resolves.toHaveLength(1);
    await expect(
      service.download('employee-1', 'document-1', projectManagerActor),
    ).resolves.toEqual(
      expect.objectContaining({ content: expect.any(Buffer) }),
    );
    await expect(
      service.upload('employee-1', pdfFile(), projectManagerActor),
    ).rejects.toThrow('not authorized');
    expect(storage.put).not.toHaveBeenCalled();
  });

  it('allows a Resource Manager to upload another employee resume', async () => {
    const { service, tx } = createHarness();

    await service.upload('employee-1', pdfFile(), resourceManagerActor);

    expect(tx.employeeDocument.create).toHaveBeenCalled();
  });

  it('denies document reads to L&D even when they have employees.read.all', async () => {
    const { service } = createHarness();

    await expect(
      service.list('employee-1', learningActor),
    ).rejects.toThrow('not authorized');
  });

  it('downloads only the current metadata key and writes a download audit record', async () => {
    const { service, storage, prisma } = createHarness();

    await service.download('employee-1', 'document-1', employeeActor);

    expect(storage.get).toHaveBeenCalledWith('documents/key-1/resume.pdf');
    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'DOWNLOAD' }),
    });
  });

  it('does not expose storage details when the stored file is missing', async () => {
    const { service, storage } = createHarness();
    storage.get.mockRejectedValue(
      Object.assign(new Error('ENOENT: private path'), { code: 'ENOENT' }),
    );

    await expect(
      service.download('employee-1', 'document-1', employeeActor),
    ).rejects.toThrow('Stored document file is unavailable');
  });

  it('replaces the metadata, audits the replacement, and removes the old object', async () => {
    const { service, tx, storage } = createHarness();

    await service.replace(
      'employee-1',
      'document-1',
      docxFile(),
      employeeActor,
    );

    expect(tx.employeeDocument.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          mimeType:
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        }),
      }),
    );
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'REPLACE' }),
    });
    expect(storage.delete).toHaveBeenCalledWith('documents/key-1/resume.pdf');
  });

  it('deletes metadata and storage and writes a delete audit record', async () => {
    const { service, tx, storage } = createHarness();

    await service.remove('employee-1', 'document-1', employeeActor);

    expect(tx.employeeDocument.delete).toHaveBeenCalledWith({
      where: { id: 'document-1' },
    });
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'DELETE' }),
    });
    expect(storage.delete).toHaveBeenCalledWith('documents/key-1/resume.pdf');
  });
});
