jest.mock('@nestjs/common', () => ({
  BadRequestException: class BadRequestException extends Error {},
  ForbiddenException: class ForbiddenException extends Error {},
  Injectable: () => (target: any) => target,
  NotFoundException: class NotFoundException extends Error {},
}));

jest.mock('../prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

import { AuditService } from './audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedUser } from '../auth/auth.types';

const admin: AuthenticatedUser = {
  id: 'admin-1',
  email: 'admin@example.test',
  displayName: 'Platform Admin',
  employeeId: null,
  roles: ['ADMIN'],
  permissions: ['audit.read'],
};

const manager: AuthenticatedUser = {
  ...admin,
  id: 'manager-1',
  roles: ['RESOURCE_MANAGER'],
};

describe('AuditService', () => {
  const record = {
    id: 'audit-1',
    entityType: 'ALLOCATION',
    entityId: 'allocation-1',
    action: 'CREATE',
    actorId: 'manager-1',
    actorDisplayName: 'Resource Manager',
    timestamp: new Date('2026-11-30T10:00:00Z'),
    correlationId: 'corr-1',
    ipAddress: '203.0.113.7',
    justification: 'Project staffing',
    beforeValue: null,
    afterValue: JSON.stringify({
      allocationPercentage: 50,
      passwordHash: 'should-not-survive-read',
    }),
    metadata: { approvalHistoryId: 'history-1' },
  };

  let prisma: any;
  let service: AuditService;

  beforeEach(() => {
    prisma = {
      auditLog: {
        findMany: jest.fn().mockResolvedValue([record]),
        count: jest.fn().mockResolvedValue(1),
        findUnique: jest.fn().mockResolvedValue(record),
        create: jest.fn(),
      },
      auditRetentionPolicy: {
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn().mockResolvedValue(null),
        upsert: jest.fn().mockResolvedValue({
          id: 'policy-1',
          entityType: 'ALLOCATION',
          retentionDays: 365,
          reason: 'Compliance review approved one year',
          updatedBy: 'admin-1',
          updatedAt: new Date('2026-11-30T10:00:00Z'),
        }),
      },
      $transaction: jest.fn(async (input: any) =>
        typeof input === 'function' ? input(prisma) : Promise.all(input),
      ),
    };
    service = new AuditService(prisma as unknown as PrismaService);
  });

  it('filters, sorts, and paginates audit events', async () => {
    const result = await service.listAuditLogs({
      page: 2,
      limit: 10,
      entityType: 'ALLOCATION',
      entityId: 'allocation-1',
      action: 'CREATE',
      actorId: 'manager-1',
      correlationId: 'corr-1',
      from: '2026-11-01',
      to: '2026-11-30T23:59:59.999Z',
    });

    expect(prisma.auditLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          entityType: 'ALLOCATION',
          entityId: 'allocation-1',
          action: 'CREATE',
          actorId: 'manager-1',
          correlationId: 'corr-1',
          timestamp: {
            gte: new Date('2026-11-01'),
            lte: new Date('2026-11-30T23:59:59.999Z'),
          },
        }),
        orderBy: [{ timestamp: 'desc' }, { id: 'desc' }],
        skip: 10,
        take: 10,
      }),
    );
    expect(result.page).toBe(2);
    expect(result.data[0].id).toBe('audit-1');
    expect(result.data[0].correlationId).toBe('corr-1');
  });

  it('re-sanitizes stored values so legacy secrets are never exposed', async () => {
    const result = await service.listAuditLogs({});
    expect(result.data[0].after).toEqual({
      allocationPercentage: 50,
      passwordHash: '[redacted]',
    });
    expect(JSON.stringify(result.data[0])).not.toContain(
      'should-not-survive-read',
    );
  });

  it('rejects inverted date ranges', async () => {
    await expect(
      service.listAuditLogs({ from: '2026-12-01', to: '2026-11-01' }),
    ).rejects.toThrow('from must be before or equal to to');
  });

  it('clamps pagination limits', async () => {
    await service.listAuditLogs({ limit: 1000, page: 0 });
    expect(prisma.auditLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 100, skip: 0 }),
    );
  });

  it('throws when an audit event does not exist', async () => {
    prisma.auditLog.findUnique.mockResolvedValue(null);
    await expect(service.getAuditLog('missing')).rejects.toThrow(
      'Audit event not found',
    );
  });

  it('allows only administrators to configure retention policies', async () => {
    await expect(
      service.upsertRetentionPolicy(
        'ALLOCATION',
        { retentionDays: 365, reason: 'Approved by compliance review' },
        manager,
      ),
    ).rejects.toThrow('Only administrators');
    expect(prisma.auditRetentionPolicy.upsert).not.toHaveBeenCalled();
  });

  it('rejects unknown entity types and missing justification', async () => {
    await expect(
      service.upsertRetentionPolicy(
        'NOT_AN_ENTITY',
        { retentionDays: 365, reason: 'Approved by compliance review' },
        admin,
      ),
    ).rejects.toThrow('Unknown audit entity type');

    await expect(
      service.upsertRetentionPolicy(
        'ALLOCATION',
        { retentionDays: 365, reason: 'short' },
        admin,
      ),
    ).rejects.toThrow('at least 10 characters');
  });

  it('records an audit event when an administrator changes retention', async () => {
    const policy = await service.upsertRetentionPolicy(
      'ALLOCATION',
      { retentionDays: 365, reason: 'Approved by compliance review' },
      admin,
    );

    expect(policy.retentionDays).toBe(365);
    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        entityType: 'AUDIT_RETENTION_POLICY',
        action: 'CREATE',
        actorId: 'admin-1',
        justification: 'Approved by compliance review',
      }),
    });
  });
});
