/**
 * REAL PostgreSQL integration tests (not mocks).
 *
 * Opt-in only: run with RUN_DB_INTEGRATION=1 against a configured database.
 * These tests prove database-level behavior that mocked unit tests cannot:
 *  - the immutability trigger rejects UPDATE and DELETE on "AuditLog";
 *  - business mutations roll back when the audit write fails;
 *  - audit rows persist structured before/after, IP, and correlation values.
 *
 * Audit rows created here are append-only by design (they cannot be deleted,
 * even by this suite) and use a recognizable "integration-itest-" entityId
 * prefix. No existing records are modified or removed.
 */
import { randomUUID } from 'crypto';

jest.mock('@nestjs/common', () => ({
  Injectable: () => (target: any) => target,
}));

import { config } from 'dotenv';
import { resolve } from 'path';
import { PrismaService } from '../prisma/prisma.service';
import { buildAuditRecord } from './audit-record';
import { runWithRequestContext } from '../common/request-context';

config({ path: resolve(__dirname, '../../.env') });

const enabled =
  process.env.RUN_DB_INTEGRATION === '1' && Boolean(process.env.DATABASE_URL);

(enabled ? describe : describe.skip)(
  'Audit PostgreSQL integration (real database)',
  () => {
    const prisma = new PrismaService();
    const marker = `integration-itest-${randomUUID()}`;
    let auditId: string;

    beforeAll(async () => {
      await prisma.$connect();
    }, 30000);

    afterAll(async () => {
      await prisma.$disconnect();
    });

    it('persists an audit event with context and structured values', async () => {
      const created = await runWithRequestContext(
        { correlationId: marker, ipAddress: '203.0.113.7' },
        () =>
          prisma.auditLog.create({
            data: buildAuditRecord({
              entityType: 'ALLOCATION',
              entityId: marker,
              action: 'CREATE',
              actorId: null,
              before: null,
              after: { allocationPercentage: 50, passwordHash: 'secret' },
              justification: 'Integration verification',
              metadata: { suite: 'audit.integration' },
            }),
          }),
      );
      auditId = created.id;

      const stored = await prisma.auditLog.findUnique({
        where: { id: auditId },
      });
      expect(stored?.correlationId).toBe(marker);
      expect(stored?.ipAddress).toBe('203.0.113.7');
      expect(stored?.justification).toBe('Integration verification');
      expect(JSON.parse(stored!.afterValue!).passwordHash).toBe('[redacted]');
    }, 30000);

    it('rejects UPDATE on audit records at the database level', async () => {
      await expect(
        prisma.auditLog.update({
          where: { id: auditId },
          data: { justification: 'tampered' },
        }),
      ).rejects.toThrow(/immutable/i);

      const stored = await prisma.auditLog.findUnique({
        where: { id: auditId },
      });
      expect(stored?.justification).toBe('Integration verification');
    }, 30000);

    it('rejects DELETE on audit records at the database level', async () => {
      await expect(
        prisma.auditLog.delete({ where: { id: auditId } }),
      ).rejects.toThrow(/immutable/i);

      const stored = await prisma.auditLog.findUnique({
        where: { id: auditId },
      });
      expect(stored).not.toBeNull();
    }, 30000);

    it('rolls back the business mutation when the audit insert fails', async () => {
      const projectCode = `it-audit-rollback-${randomUUID()}`;

      await expect(
        prisma.$transaction(async (tx) => {
          await tx.project.create({
            data: { name: 'Rollback probe', code: projectCode },
          });
          // Force a real database failure in the audit write (NOT NULL
          // violation on "action"), aborting the whole transaction.
          await tx.$executeRawUnsafe(
            `INSERT INTO "AuditLog" ("id", "entityType", "entityId") VALUES ($1, $2, $3)`,
            randomUUID(),
            'PROJECT',
            projectCode,
          );
        }),
      ).rejects.toThrow();

      const project = await prisma.project.findUnique({
        where: { code: projectCode },
      });
      expect(project).toBeNull();

      const audits = await prisma.auditLog.findMany({
        where: { entityId: projectCode },
      });
      expect(audits).toHaveLength(0);
    }, 30000);

    it('rolls back the audit record when the business mutation fails afterwards', async () => {
      const projectCode = `it-audit-rollback2-${randomUUID()}`;
      const entityId = `${marker}-rollback`;

      await expect(
        prisma.$transaction(async (tx) => {
          await tx.auditLog.create({
            data: buildAuditRecord({
              entityType: 'PROJECT',
              entityId,
              action: 'CREATE',
            }),
          });
          await tx.project.create({
            data: { name: 'Rollback probe 2', code: projectCode },
          });
          throw new Error('business failure after audit write');
        }),
      ).rejects.toThrow('business failure after audit write');

      const audits = await prisma.auditLog.findMany({ where: { entityId } });
      expect(audits).toHaveLength(0);
    }, 30000);
  },
);
