-- Section 5.6 Audit and Compliance: additive columns, indexes, retention
-- configuration table, and database-level immutability for audit records.
-- Existing audit rows are preserved; all new columns are nullable.

ALTER TABLE "AuditLog"
  ADD COLUMN "actorDisplayName" TEXT,
  ADD COLUMN "ipAddress" TEXT,
  ADD COLUMN "correlationId" TEXT,
  ADD COLUMN "justification" TEXT,
  ADD COLUMN "metadata" JSONB;

CREATE INDEX "AuditLog_entityType_timestamp_idx" ON "AuditLog"("entityType", "timestamp");
CREATE INDEX "AuditLog_entityId_idx" ON "AuditLog"("entityId");
CREATE INDEX "AuditLog_action_idx" ON "AuditLog"("action");
CREATE INDEX "AuditLog_actorId_idx" ON "AuditLog"("actorId");
CREATE INDEX "AuditLog_correlationId_idx" ON "AuditLog"("correlationId");
CREATE INDEX "AuditLog_timestamp_idx" ON "AuditLog"("timestamp");

CREATE TABLE "AuditRetentionPolicy" (
    "id" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "retentionDays" INTEGER,
    "reason" TEXT,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AuditRetentionPolicy_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AuditRetentionPolicy_entityType_key" ON "AuditRetentionPolicy"("entityType");

-- Immutability: audit records can never be updated or deleted, even by
-- direct SQL through the application connection. Retention enforcement is
-- intentionally NOT automated; no deletion job exists.
CREATE OR REPLACE FUNCTION audit_log_prevent_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'AuditLog records are immutable and cannot be %', TG_OP
    USING ERRCODE = 'check_violation';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_log_immutable
  BEFORE UPDATE OR DELETE ON "AuditLog"
  FOR EACH ROW EXECUTE FUNCTION audit_log_prevent_mutation();
