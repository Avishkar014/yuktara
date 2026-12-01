/**
 * Mocked unit tests for the bulk-import processing core.
 * Transaction rollback semantics are simulated here (callback rejection);
 * real PostgreSQL behavior is covered separately by the opt-in
 * integration suite.
 */
jest.mock('@nestjs/common', () => ({
  BadRequestException: class BadRequestException extends Error {},
  Injectable: () => (target: any) => target,
}));

jest.mock('../../prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

import { BulkImportService } from './bulk-import.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedUser } from '../../auth/auth.types';
import { BULK_IMPORT_COLUMNS } from './bulk-import.schema';
import { buildCsv } from './csv';

const actor: AuthenticatedUser = {
  id: 'admin-1',
  email: 'admin@example.test',
  displayName: 'Platform Admin',
  employeeId: null,
  roles: ['ADMIN'],
  permissions: ['employees.manage'],
};

function row(values: Record<string, string>): string[] {
  return BULK_IMPORT_COLUMNS.map((column) => values[column] ?? '');
}

const baseProfile = {
  firstName: 'Asha',
  lastName: 'Rao',
  phone: '',
  title: 'Engineer',
  workMode: 'REMOTE',
  shift: 'MORNING',
  location: 'Bengaluru',
  availabilityPercentage: '100',
  hireDate: '2024-01-15',
};

function csvFile(rows: Array<Record<string, string>>) {
  const buffer = Buffer.from(
    buildCsv([[...BULK_IMPORT_COLUMNS], ...rows.map(row)]),
    'utf8',
  );
  return {
    originalname: 'import.csv',
    mimetype: 'text/csv',
    size: buffer.length,
    buffer,
  };
}

function setup(options: {
  existingEmployees?: any[];
  transactionExistingEmployees?: any[];
  skills?: Array<{ id: string; name: string }>;
  catalogSkillCounts?: number[];
  employeeSkillCounts?: number[];
  existingCertifications?: Array<{ id: string; name: string }>;
  auditFailOn?: (data: any) => boolean;
  certificationCounts?: number[];
} = {}) {
  const catalogSkillCounts = [...(options.catalogSkillCounts ?? [0])];
  const counts = [...(options.employeeSkillCounts ?? [])];
  const certificationCounts = [...(options.certificationCounts ?? [])];
  const tx: any = {
    employee: {
      findUnique: jest.fn().mockImplementation(async ({ where }: any) => {
        const found = (
          options.transactionExistingEmployees ?? options.existingEmployees ?? []
        ).find(
          (employee) => employee.employeeNumber === where.employeeNumber,
        );
        return found ?? null;
      }),
      create: jest.fn().mockImplementation(async ({ data }: any) => ({
        id: `new-${data.employeeNumber}`,
        ...data,
        status: 'ACTIVE',
      })),
    },
    employeeSkill: {
      createMany: jest.fn().mockImplementation(async () => ({
        count: counts.length ? counts.shift()! : 1,
      })),
      findUnique: jest.fn().mockImplementation(async ({ where }: any) => ({
        id: `es-${where.employeeId_skillId.skillId}`,
        employeeId: where.employeeId_skillId.employeeId,
        skillId: where.employeeId_skillId.skillId,
        proficiencyLevel: 4,
      })),
    },
    skill: {
      createMany: jest.fn().mockImplementation(async () => ({
        count: catalogSkillCounts.length ? catalogSkillCounts.shift()! : 0,
      })),
      findFirst: jest.fn().mockImplementation(async ({ where }: any) => {
        const requested = where.name.equals.toLowerCase();
        return (options.skills ?? [{ id: 'skill-react', name: 'React' }]).find(
          (skill) => skill.name.toLowerCase() === requested,
        ) ?? { id: 'skill-react', name: where.name.equals };
      }),
    },
    certification: {
      findFirst: jest.fn().mockImplementation(async ({ where }: any) => {
        const name = where.name.equals.toLowerCase();
        return (
          (options.existingCertifications ?? []).find(
            (cert) => cert.name.toLowerCase() === name,
          ) ?? null
        );
      }),
      createMany: jest.fn().mockImplementation(async () => ({
        count: certificationCounts.length ? certificationCounts.shift()! : 1,
      })),
    },
    auditLog: {
      create: jest.fn().mockImplementation(async ({ data }: any) => {
        if (options.auditFailOn?.(data)) {
          throw new Error('audit write failed');
        }
        return data;
      }),
    },
  };

  const prisma: any = {
    employee: {
      findMany: jest.fn().mockResolvedValue(options.existingEmployees ?? []),
    },
    auditLog: { create: jest.fn().mockResolvedValue({}) },
    $transaction: jest.fn(async (input: any) =>
      typeof input === 'function' ? input(tx) : Promise.all(input),
    ),
  };

  return {
    service: new BulkImportService(prisma as unknown as PrismaService),
    prisma,
    tx,
  };
}

describe('BulkImportService processing core', () => {
  it('creates a catalog skill once, creates its employee skill, and audits both', async () => {
    const { service, tx } = setup({
      catalogSkillCounts: [1],
      employeeSkillCounts: [1],
    });

    const report = await service.process(
      csvFile([
        {
          ...baseProfile,
          employeeNumber: 'E1',
          email: 'asha@example.test',
          skillName: 'React',
          proficiencyLevel: '4',
        },
      ]),
      false,
      actor,
    );

    expect(report.skillsAdded).toBe(1);
    expect(report.employeesCreated).toBe(1);
    expect(report.processedRows).toBe(1);
    const skillAudits = tx.auditLog.create.mock.calls
      .map((call: any[]) => call[0].data)
      .filter((data: any) =>
        ['SKILL', 'EMPLOYEE_SKILL'].includes(data.entityType),
      );
    expect(skillAudits.map((data: any) => data.entityType).sort()).toEqual([
      'EMPLOYEE_SKILL',
      'SKILL',
    ]);
    expect(skillAudits.every((data: any) => data.action === 'CREATE')).toBe(true);
    expect(skillAudits.every((data: any) => data.actorId === 'admin-1')).toBe(true);
  });

  it('detects a reused catalog skill from createMany count without a catalog audit', async () => {
    const existing = {
      id: 'emp-E1',
      employeeNumber: 'E1',
      email: 'asha@example.test',
      phone: null,
      status: 'ACTIVE',
      skills: [], // snapshot stale on purpose: DB is authoritative
      certifications: [],
    };
    const { service, tx } = setup({
      existingEmployees: [existing],
      catalogSkillCounts: [0],
      employeeSkillCounts: [1],
    });

    const report = await service.process(
      csvFile([
        {
          ...baseProfile,
          employeeNumber: 'E1',
          email: 'asha@example.test',
          skillName: 'React',
          proficiencyLevel: '4',
        },
      ]),
      true,
      actor,
    );

    expect(report.skillsAdded).toBe(1);
    expect(report.rows[0].status).toBe('PROCESSED');
    const skillAudits = tx.auditLog.create.mock.calls
      .map((call: any[]) => call[0].data)
      .filter((data: any) => data.entityType === 'SKILL');
    expect(skillAudits).toHaveLength(0);
    // Existing employee profile is never updated.
    expect(tx.employee.create).not.toHaveBeenCalled();
  });

  it('is idempotent on retry: second identical import adds nothing', async () => {
    const existing = {
      id: 'emp-E1',
      employeeNumber: 'E1',
      email: 'asha@example.test',
      phone: null,
      status: 'ACTIVE',
      skills: [{ skillId: 'skill-react', skill: { name: 'React' } }],
      certifications: [{ name: 'AWS' }],
    };
    const { service } = setup({
      existingEmployees: [existing],
      employeeSkillCounts: [0],
      existingCertifications: [{ id: 'cert-1', name: 'AWS' }],
      certificationCounts: [0],
    });

    const report = await service.process(
      csvFile([
        {
          ...baseProfile,
          employeeNumber: 'E1',
          email: 'asha@example.test',
          skillName: 'React',
          proficiencyLevel: '4',
          certificationName: 'AWS',
          certificationIssueDate: '2025-01-01',
          certificationExpiryDate: '2027-01-01',
        },
      ]),
      true,
      actor,
    );

    expect(report.skillsAdded).toBe(0);
    expect(report.certificationsAdded).toBe(0);
    expect(report.employeesCreated).toBe(0);
    expect(report.rows[0].status).toBe('SKIPPED_EXISTING_DATA');
    expect(report.failedProcessingRows).toBe(0);
  });

  it('skips duplicate certifications case-insensitively without failing the row', async () => {
    const existing = {
      id: 'emp-E1',
      employeeNumber: 'E1',
      email: 'asha@example.test',
      phone: null,
      status: 'ACTIVE',
      skills: [],
      certifications: [{ name: 'AWS' }],
    };
    const { service, tx } = setup({
      existingEmployees: [existing],
      existingCertifications: [{ id: 'cert-1', name: 'AWS' }],
      certificationCounts: [0],
    });

    const report = await service.process(
      csvFile([
        {
          ...baseProfile,
          employeeNumber: 'E1',
          email: 'asha@example.test',
          certificationName: 'aws',
          certificationIssueDate: '2025-01-01',
          certificationExpiryDate: '2027-01-01',
        },
      ]),
      true,
      actor,
    );

    expect(report.certificationsAdded).toBe(0);
    expect(report.rows[0].status).toBe('SKIPPED_EXISTING_DATA');
    expect(tx.certification.createMany).toHaveBeenCalled();
  });

  it('treats a concurrent certification insert as a skip without aborting the transaction', async () => {
    const existing = {
      id: 'emp-E1',
      employeeNumber: 'E1',
      email: 'asha@example.test',
      phone: null,
      status: 'ACTIVE',
      skills: [],
      certifications: [],
    };
    const { service } = setup({
      existingEmployees: [existing],
      certificationCounts: [0],
    });

    const report = await service.process(
      csvFile([
        {
          ...baseProfile,
          employeeNumber: 'E1',
          email: 'asha@example.test',
          certificationName: 'AWS',
          certificationIssueDate: '2025-01-01',
          certificationExpiryDate: '2027-01-01',
        },
      ]),
      true,
      actor,
    );

    expect(report.certificationsAdded).toBe(0);
    expect(report.rows[0].status).toBe('SKIPPED_EXISTING_DATA');
    expect(report.failedProcessingRows).toBe(0);
  });

  it('rolls back the whole employee group when a skill audit write fails, without affecting other employees', async () => {
    const { service, tx } = setup({
      skills: [
        { id: 'skill-react', name: 'React' },
        { id: 'skill-node', name: 'Node.js' },
      ],
      auditFailOn: (data) =>
        data.entityType === 'EMPLOYEE_SKILL' &&
        data.metadata?.employeeId === 'new-E1',
    });

    const report = await service.process(
      csvFile([
        {
          ...baseProfile,
          employeeNumber: 'E1',
          email: 'e1@example.test',
          skillName: 'React',
          proficiencyLevel: '4',
        },
        {
          ...baseProfile,
          employeeNumber: 'E2',
          email: 'e2@example.test',
          skillName: 'Node.js',
          proficiencyLevel: '3',
        },
      ]),
      false,
      actor,
    );

    // E1 group failed atomically (mock tx rejects => Prisma rolls back).
    expect(report.rows[0].status).toBe('PROCESSING_FAILED');
    expect(report.rows[0].errors[0].message).toContain('rolled back');
    // E2 group committed independently (partial processing).
    expect(report.rows[1].status).toBe('PROCESSED');
    expect(report.employeesCreated).toBe(1);
    expect(report.skillsAdded).toBe(1);
    expect(report.failedProcessingRows).toBe(1);
    expect(tx.employee.create).toHaveBeenCalledTimes(2);
  });

  it('processes valid rows while rejecting invalid rows with reasons', async () => {
    const { service } = setup();

    const report = await service.process(
      csvFile([
        {
          ...baseProfile,
          employeeNumber: 'E1',
          email: 'e1@example.test',
          skillName: 'React',
          proficiencyLevel: '4',
        },
        {
          ...baseProfile,
          employeeNumber: 'E2',
          email: 'not-an-email',
        },
      ]),
      false,
      actor,
    );

    expect(report.totalRows).toBe(2);
    expect(report.validRows).toBe(1);
    expect(report.invalidRows).toBe(1);
    expect(report.processedRows).toBe(1);
    expect(report.rows[1].status).toBe('VALIDATION_FAILED');
    expect(report.rows[1].errors[0].message).toContain('email');
  });

  it('rejects existing employees unless allowExisting is explicitly set', async () => {
    const existing = {
      id: 'emp-E1',
      employeeNumber: 'E1',
      email: 'asha@example.test',
      phone: null,
      status: 'ACTIVE',
      skills: [],
      certifications: [],
    };
    const { service, tx } = setup({ existingEmployees: [existing] });

    const report = await service.process(
      csvFile([
        {
          ...baseProfile,
          employeeNumber: 'E1',
          email: 'asha@example.test',
          skillName: 'React',
          proficiencyLevel: '4',
        },
      ]),
      false,
      actor,
    );

    expect(report.rows[0].status).toBe('VALIDATION_FAILED');
    expect(report.rows[0].errors[0].message).toContain('allowExisting');
    expect(tx.employeeSkill.createMany).not.toHaveBeenCalled();
  });

  it('rechecks allowExisting inside the group transaction for a concurrent employee', async () => {
    const concurrentEmployee = {
      id: 'emp-E1',
      employeeNumber: 'E1',
      email: 'asha@example.test',
      phone: null,
      status: 'ACTIVE',
      skills: [],
      certifications: [],
    };
    const { service, tx } = setup({
      // Validation sees no employee, then the transactional read sees a
      // concurrently-created one.
      transactionExistingEmployees: [concurrentEmployee],
    });

    const report = await service.process(
      csvFile([{
        ...baseProfile,
        employeeNumber: 'E1',
        email: 'asha@example.test',
        skillName: 'React',
        proficiencyLevel: '4',
      }]),
      false,
      actor,
    );

    expect(report.rows[0].status).toBe('PROCESSING_FAILED');
    expect(report.rows[0].errors[0].message).toContain('allowExisting=true');
    expect(tx.employeeSkill.createMany).not.toHaveBeenCalled();
  });

  it('surfaces a summary-audit failure honestly instead of reporting silent success', async () => {
    const { service, prisma } = setup();
    prisma.auditLog.create.mockRejectedValue(new Error('summary audit down'));

    await expect(
      service.process(
        csvFile([
          {
            ...baseProfile,
            employeeNumber: 'E1',
            email: 'e1@example.test',
          },
        ]),
        false,
        actor,
      ),
    ).rejects.toThrow(/summary audit could not be recorded/);
  });
});
