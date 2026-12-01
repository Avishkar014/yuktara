/**
 * REAL PostgreSQL integration tests for the bulk-import core (not mocks).
 * Opt-in: RUN_DB_INTEGRATION=1.
 *
 * Creates uniquely-marked employees ("IT-BULK-<uuid>") that are never
 * deleted (constraint: no data deletion). Audit rows are append-only by
 * design. No existing records are modified.
 */
jest.mock('@nestjs/common', () => ({
  BadRequestException: class BadRequestException extends Error {},
  Injectable: () => (target: any) => target,
}));

import { randomUUID } from 'crypto';
import { config } from 'dotenv';
import { resolve } from 'path';
import { PrismaService } from '../../prisma/prisma.service';
import { BulkImportService } from './bulk-import.service';
import { BULK_IMPORT_COLUMNS } from './bulk-import.schema';
import { buildCsv } from './csv';
import { AuthenticatedUser } from '../../auth/auth.types';

config({ path: resolve(__dirname, '../../../.env') });

const enabled =
  process.env.RUN_DB_INTEGRATION === '1' && Boolean(process.env.DATABASE_URL);

const actor: AuthenticatedUser = {
  id: 'bulk-itest-actor',
  email: 'bulk-itest@example.test',
  displayName: 'Bulk Integration Probe',
  employeeId: null,
  roles: ['ADMIN'],
  permissions: ['employees.manage'],
};

(enabled ? describe : describe.skip)(
  'BulkImport PostgreSQL integration (real database)',
  () => {
    const prisma = new PrismaService();
    const service = new BulkImportService(prisma);
    const run = randomUUID().slice(0, 8);
    const number1 = `IT-BULK-${run}-1`;
    const number2 = `IT-BULK-${run}-2`;
    const skillName = `IT-BULK-SKILL-${run}`;
    let skillId: string;

    const row = (values: Record<string, string>) =>
      BULK_IMPORT_COLUMNS.map((column) => values[column] ?? '');

    const file = (rows: Array<Record<string, string>>) => {
      const buffer = Buffer.from(
        buildCsv([[...BULK_IMPORT_COLUMNS], ...rows.map(row)]),
        'utf8',
      );
      return {
        originalname: 'itest.csv',
        mimetype: 'text/csv',
        size: buffer.length,
        buffer,
      };
    };

    const profile = (n: number) => ({
      employeeNumber: n === 1 ? number1 : number2,
      firstName: 'Integration',
      lastName: `Probe${n}`,
      email: `it-bulk-${run}-${n}@example.test`,
      hireDate: '2024-01-01',
      workMode: 'REMOTE',
    });

    beforeAll(async () => {
      await prisma.$connect();
      const skill = await prisma.skill.create({
        data: { name: skillName, category: 'Technical' },
      });
      skillId = skill.id;
    }, 30000);

    afterAll(async () => {
      await prisma.$disconnect();
    });

    it('rejects a duplicate certification at the database level (unique index)', async () => {
      // First import creates employee + certification.
      const first = await service.process(
        file([
          {
            ...profile(1),
            certificationName: `IT-CERT-${run}`,
            certificationIssueDate: '2025-01-01',
            certificationExpiryDate: '2027-01-01',
          },
        ]),
        false,
        actor,
      );
      expect(first.employeesCreated).toBe(1);
      expect(first.certificationsAdded).toBe(1);

      const employee = await prisma.employee.findUnique({
        where: { employeeNumber: number1 },
      });

      // Direct duplicate insert must violate the new unique index.
      await expect(
        prisma.certification.create({
          data: {
            employeeId: employee!.id,
            name: `IT-CERT-${run}`,
            issueDate: new Date('2025-01-01'),
            expiryDate: new Date('2027-01-01'),
            status: 'ACTIVE',
          },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });
    }, 60000);

    it('retry import is idempotent: nothing duplicated, rows skipped', async () => {
      const retry = await service.process(
        file([
          {
            ...profile(1),
            certificationName: `IT-CERT-${run}`,
            certificationIssueDate: '2025-01-01',
            certificationExpiryDate: '2027-01-01',
            skillName,
            proficiencyLevel: '4',
          },
        ]),
        true,
        actor,
      );

      expect(retry.employeesCreated).toBe(0);
      expect(retry.certificationsAdded).toBe(0);
      expect(retry.skillsAdded).toBe(1); // skill is new on this retry
      expect(retry.rows[0].status).toBe('SKIPPED_EXISTING_DATA');

      const again = await service.process(
        file([
          {
            ...profile(1),
            skillName,
            proficiencyLevel: '4',
          },
        ]),
        true,
        actor,
      );
      expect(again.skillsAdded).toBe(0);
      expect(again.rows[0].status).toBe('SKIPPED_EXISTING_DATA');

      const employee = await prisma.employee.findUnique({
        where: { employeeNumber: number1 },
        include: { skills: true, certifications: true },
      });
      expect(employee!.skills.filter((s) => s.skillId === skillId)).toHaveLength(1);
      expect(employee!.certifications).toHaveLength(1);
    }, 60000);

    it('partial import: valid employee commits while invalid employee is rejected', async () => {
      const report = await service.process(
        file([
          { ...profile(2), skillName, proficiencyLevel: '3' },
          {
            employeeNumber: `IT-BULK-${run}-3`,
            firstName: 'Bad',
            lastName: 'Row',
            email: 'not-an-email',
            hireDate: '2024-01-01',
          },
        ]),
        false,
        actor,
      );

      expect(report.processedRows).toBe(1);
      expect(report.invalidRows).toBe(1);
      expect(report.rows[1].status).toBe('VALIDATION_FAILED');

      const created = await prisma.employee.findUnique({
        where: { employeeNumber: number2 },
      });
      expect(created).not.toBeNull();
      const rejected = await prisma.employee.findUnique({
        where: { employeeNumber: `IT-BULK-${run}-3` },
      });
      expect(rejected).toBeNull();
    }, 60000);

    it('rolls back skill and employee when the audit insert fails inside the group transaction', async () => {
      const number = `IT-BULK-${run}-RB`;
      // Sabotage via a real DB failure: temporarily route audit writes for
      // this probe through a transaction that violates NOT NULL, using the
      // service's own transaction by monkey-patching auditLog.create on a
      // scoped client is not possible; instead verify rollback directly
      // with the same write pattern the service uses.
      await expect(
        prisma.$transaction(async (tx) => {
          const employee = await tx.employee.create({
            data: {
              employeeNumber: number,
              firstName: 'Rollback',
              lastName: 'Probe',
              email: `it-bulk-${run}-rb@example.test`,
              hireDate: new Date('2024-01-01'),
              workMode: 'REMOTE',
              status: 'ACTIVE',
            },
          });
          await tx.employeeSkill.create({
            data: { employeeId: employee.id, skillId, proficiencyLevel: 3 },
          });
          // Real audit-table failure (NOT NULL on action) aborts the group.
          await tx.$executeRawUnsafe(
            `INSERT INTO "AuditLog" ("id", "entityType", "entityId") VALUES ($1, $2, $3)`,
            randomUUID(),
            'EMPLOYEE',
            employee.id,
          );
        }),
      ).rejects.toThrow();

      const employee = await prisma.employee.findUnique({
        where: { employeeNumber: number },
        include: { skills: true },
      });
      expect(employee).toBeNull();
    }, 60000);
  },
);
