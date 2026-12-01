import {
  buildAuditRecord,
  sanitizeAuditValue,
} from './audit-record';
import { runWithRequestContext } from '../common/request-context';

describe('audit-record', () => {
  it('redacts sensitive keys recursively in before/after values', () => {
    const record = buildAuditRecord({
      entityType: 'USER',
      entityId: 'user-1',
      action: 'UPDATE',
      actorId: 'admin-1',
      before: {
        displayName: 'Admin',
        passwordHash: 'bcrypt-secret',
        nested: { refreshToken: 'opaque-token', keep: 'value' },
        sessions: [{ tokenHash: 'hash', id: 'session-1' }],
      },
      after: { displayName: 'Admin 2', password: 'plain-secret' },
    });

    const before = JSON.parse(record.beforeValue!);
    const after = JSON.parse(record.afterValue!);
    expect(before.passwordHash).toBe('[redacted]');
    expect(before.nested.refreshToken).toBe('[redacted]');
    expect(before.nested.keep).toBe('value');
    expect(before.sessions[0].tokenHash).toBe('[redacted]');
    expect(after.password).toBe('[redacted]');
    expect(record.beforeValue).not.toContain('bcrypt-secret');
    expect(record.beforeValue).not.toContain('opaque-token');
    expect(record.afterValue).not.toContain('plain-secret');
  });

  it('serializes dates and truncates oversized payloads', () => {
    const long = 'x'.repeat(5000);
    const sanitized = sanitizeAuditValue({
      when: new Date('2026-11-30T00:00:00Z'),
      long,
    }) as Record<string, unknown>;
    expect(sanitized.when).toBe('2026-11-30T00:00:00.000Z');
    expect((sanitized.long as string).length).toBeLessThan(2100);
  });

  it('captures IP and correlation from the trusted request context', () => {
    const record = runWithRequestContext(
      { correlationId: 'corr-123', ipAddress: '203.0.113.7' },
      () =>
        buildAuditRecord({
          entityType: 'ALLOCATION',
          entityId: 'allocation-1',
          action: 'CREATE',
          actorId: 'manager-1',
          after: { allocationPercentage: 50 },
          justification: '  Project staffing  ',
        }),
    );

    expect(record.correlationId).toBe('corr-123');
    expect(record.ipAddress).toBe('203.0.113.7');
    expect(record.justification).toBe('Project staffing');
    expect(record.actorId).toBe('manager-1');
  });

  it('leaves IP and correlation null outside a request context', () => {
    const record = buildAuditRecord({
      entityType: 'EMPLOYEE',
      entityId: 'employee-1',
      action: 'CREATE',
    });
    expect(record.correlationId).toBeNull();
    expect(record.ipAddress).toBeNull();
    expect(record.beforeValue).toBeNull();
  });
});
