import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  EmployeeDocumentType,
  Prisma,
} from '@prisma/client';
import { randomUUID } from 'crypto';
import { buildAuditRecord } from '../audit/audit-record';
import { AuthenticatedUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import {
  DOCUMENT_STORAGE,
  DocumentStorage,
} from './document-storage';
import {
  UploadedDocumentFile,
  validateDocumentFile,
} from './employee-document-file';

const documentInclude = {
  employee: {
    select: { id: true },
  },
} satisfies Prisma.EmployeeDocumentInclude;

type EmployeeDocumentRecord = Prisma.EmployeeDocumentGetPayload<{
  include: typeof documentInclude;
}>;

@Injectable()
export class EmployeeDocumentService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(DOCUMENT_STORAGE)
    private readonly storage: DocumentStorage,
  ) {}

  private isOwnEmployee(employeeId: string, actor: AuthenticatedUser) {
    return Boolean(actor.employeeId && actor.employeeId === employeeId);
  }

  private isAuthorizedReader(employeeId: string, actor: AuthenticatedUser) {
    if (this.isOwnEmployee(employeeId, actor)) {
      return (
        actor.permissions.includes('employees.update.own') ||
        actor.permissions.includes('employees.read.own')
      );
    }

    const workforceRole = actor.roles.some((role) =>
      ['PROJECT_MANAGER', 'RESOURCE_MANAGER', 'ADMIN'].includes(role),
    );
    return workforceRole && actor.permissions.includes('employees.read.all');
  }

  private isAuthorizedManager(employeeId: string, actor: AuthenticatedUser) {
    if (this.isOwnEmployee(employeeId, actor)) {
      return actor.permissions.includes('employees.update.own');
    }

    const managerRole = actor.roles.some((role) =>
      ['RESOURCE_MANAGER', 'ADMIN'].includes(role),
    );
    return managerRole && actor.permissions.includes('employees.manage');
  }

  private assertCanRead(employeeId: string, actor: AuthenticatedUser) {
    if (!employeeId) {
      throw new ForbiddenException(
        'No employee profile is linked to your account',
      );
    }
    if (!this.isAuthorizedReader(employeeId, actor)) {
      throw new ForbiddenException(
        'You are not authorized to access employee documents',
      );
    }
  }

  private assertCanManage(employeeId: string, actor: AuthenticatedUser) {
    if (!employeeId) {
      throw new ForbiddenException(
        'No employee profile is linked to your account',
      );
    }
    if (!this.isAuthorizedManager(employeeId, actor)) {
      throw new ForbiddenException(
        'You are not authorized to manage employee documents',
      );
    }
  }

  private async assertEmployeeExists(employeeId: string) {
    const employee = await this.prisma.employee.findUnique({
      where: { id: employeeId },
      select: { id: true },
    });
    if (!employee) {
      throw new NotFoundException('Employee not found');
    }
  }

  private mapResponse(record: EmployeeDocumentRecord) {
    return {
      id: record.id,
      employeeId: record.employeeId,
      originalFilename: record.originalFilename,
      mimeType: record.mimeType,
      fileSize: record.fileSize,
      documentType: record.documentType,
      uploadedAt: record.uploadedAt.toISOString(),
    };
  }

  private auditValue(record: EmployeeDocumentRecord) {
    return {
      employeeId: record.employeeId,
      originalFilename: record.originalFilename,
      mimeType: record.mimeType,
      fileSize: record.fileSize,
      documentType: record.documentType,
      uploadedAt: record.uploadedAt.toISOString(),
    };
  }

  async upload(
    employeeId: string,
    file: UploadedDocumentFile | undefined,
    actor: AuthenticatedUser,
  ) {
    this.assertCanManage(employeeId, actor);
    const validated = validateDocumentFile(file);
    await this.assertEmployeeExists(employeeId);

    const storageKey = `documents/${randomUUID()}/${randomUUID()}${validated.extension}`;
    await this.storage.put(storageKey, validated.buffer);

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const existing = await tx.employeeDocument.findUnique({
          where: {
            employeeId_documentType: {
              employeeId,
              documentType: EmployeeDocumentType.RESUME,
            },
          },
        });
        if (existing) {
          throw new ConflictException(
            'A resume already exists for this employee; replace it instead',
          );
        }

        const document = await tx.employeeDocument.create({
          data: {
            employeeId,
            originalFilename: validated.originalFilename,
            mimeType: validated.mimeType,
            fileSize: validated.fileSize,
            storageKey,
            documentType: EmployeeDocumentType.RESUME,
          },
          include: documentInclude,
        });

        await tx.auditLog.create({
          data: buildAuditRecord({
            entityType: 'EMPLOYEE_DOCUMENT',
            entityId: document.id,
            action: 'UPLOAD',
            actorId: actor.id,
            actorDisplayName: actor.displayName,
            after: this.auditValue(document),
          }),
        });
        return document;
      });

      return this.mapResponse(created);
    } catch (error) {
      await this.storage.delete(storageKey).catch(() => undefined);
      throw error;
    }
  }

  async list(employeeId: string, actor: AuthenticatedUser) {
    this.assertCanRead(employeeId, actor);
    await this.assertEmployeeExists(employeeId);
    const documents = await this.prisma.employeeDocument.findMany({
      where: { employeeId },
      include: documentInclude,
      orderBy: { uploadedAt: 'desc' },
    });
    return documents.map((document) => this.mapResponse(document));
  }

  async download(
    employeeId: string,
    documentId: string,
    actor: AuthenticatedUser,
  ) {
    this.assertCanRead(employeeId, actor);
    const document = await this.prisma.employeeDocument.findFirst({
      where: { id: documentId, employeeId },
      include: documentInclude,
    });
    if (!document) {
      throw new NotFoundException('Employee document not found');
    }

    let content: Buffer;
    try {
      content = await this.storage.get(document.storageKey);
    } catch (error) {
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        error.code === 'ENOENT'
      ) {
        throw new NotFoundException('Stored document file is unavailable');
      }
      throw error;
    }
    await this.prisma.auditLog.create({
      data: buildAuditRecord({
        entityType: 'EMPLOYEE_DOCUMENT',
        entityId: document.id,
        action: 'DOWNLOAD',
        actorId: actor.id,
        actorDisplayName: actor.displayName,
        after: this.auditValue(document),
      }),
    });

    return {
      document: this.mapResponse(document),
      content,
    };
  }

  async replace(
    employeeId: string,
    documentId: string,
    file: UploadedDocumentFile | undefined,
    actor: AuthenticatedUser,
  ) {
    this.assertCanManage(employeeId, actor);
    const validated = validateDocumentFile(file);
    const existing = await this.prisma.employeeDocument.findFirst({
      where: { id: documentId, employeeId },
      include: documentInclude,
    });
    if (!existing) {
      throw new NotFoundException('Employee document not found');
    }

    const storageKey = `documents/${randomUUID()}/${randomUUID()}${validated.extension}`;
    await this.storage.put(storageKey, validated.buffer);

    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        const document = await tx.employeeDocument.update({
          where: { id: documentId },
          data: {
            originalFilename: validated.originalFilename,
            mimeType: validated.mimeType,
            fileSize: validated.fileSize,
            storageKey,
          },
          include: documentInclude,
        });

        await tx.auditLog.create({
          data: buildAuditRecord({
            entityType: 'EMPLOYEE_DOCUMENT',
            entityId: document.id,
            action: 'REPLACE',
            actorId: actor.id,
            actorDisplayName: actor.displayName,
            before: this.auditValue(existing),
            after: this.auditValue(document),
          }),
        });
        return document;
      });

      await this.storage.delete(existing.storageKey).catch(() => undefined);
      return this.mapResponse(updated);
    } catch (error) {
      await this.storage.delete(storageKey).catch(() => undefined);
      throw error;
    }
  }

  async remove(
    employeeId: string,
    documentId: string,
    actor: AuthenticatedUser,
  ) {
    this.assertCanManage(employeeId, actor);
    const existing = await this.prisma.employeeDocument.findFirst({
      where: { id: documentId, employeeId },
      include: documentInclude,
    });
    if (!existing) {
      throw new NotFoundException('Employee document not found');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.employeeDocument.delete({ where: { id: documentId } });
      await tx.auditLog.create({
        data: buildAuditRecord({
          entityType: 'EMPLOYEE_DOCUMENT',
          entityId: existing.id,
          action: 'DELETE',
          actorId: actor.id,
          actorDisplayName: actor.displayName,
          before: this.auditValue(existing),
        }),
      });
    });

    await this.storage.delete(existing.storageKey).catch(() => undefined);
    return { success: true };
  }
}
