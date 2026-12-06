-- Additive certification reimbursement workflow.
-- Existing employee, certification, notification, and audit records are not
-- rewritten or backfilled.

CREATE TYPE "CertificationReimbursementStatus" AS ENUM (
  'DRAFT',
  'SUBMITTED',
  'APPROVED',
  'REJECTED',
  'PAID',
  'CANCELLED'
);

ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'REIMBURSEMENT_APPROVED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'REIMBURSEMENT_REJECTED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'REIMBURSEMENT_PAID';

CREATE TABLE "CertificationReimbursement" (
  "id" TEXT NOT NULL,
  "employeeId" TEXT NOT NULL,
  "certificationName" TEXT NOT NULL,
  "certificationProvider" TEXT NOT NULL,
  "certificationDate" TIMESTAMP(3) NOT NULL,
  "requestedAmount" DECIMAL(12,2) NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'INR',
  "justification" TEXT NOT NULL,
  "status" "CertificationReimbursementStatus" NOT NULL DEFAULT 'DRAFT',
  "reviewerId" TEXT,
  "reviewRemarks" TEXT,
  "submittedDate" TIMESTAMP(3),
  "reviewedDate" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CertificationReimbursement_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "CertificationReimbursement"
  ADD CONSTRAINT "CertificationReimbursement_requestedAmount_check"
  CHECK ("requestedAmount" > 0);

ALTER TABLE "CertificationReimbursement"
  ADD CONSTRAINT "CertificationReimbursement_currency_check"
  CHECK ("currency" ~ '^[A-Z]{3}$');

ALTER TABLE "CertificationReimbursement"
  ADD CONSTRAINT "CertificationReimbursement_justification_check"
  CHECK (char_length(btrim("justification")) >= 10);

ALTER TABLE "CertificationReimbursement"
  ADD CONSTRAINT "CertificationReimbursement_employeeId_fkey"
  FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CertificationReimbursement"
  ADD CONSTRAINT "CertificationReimbursement_reviewerId_fkey"
  FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "CertificationReimbursement_employeeId_status_idx"
  ON "CertificationReimbursement"("employeeId", "status");
CREATE INDEX "CertificationReimbursement_status_submittedDate_idx"
  ON "CertificationReimbursement"("status", "submittedDate");
CREATE INDEX "CertificationReimbursement_reviewerId_status_idx"
  ON "CertificationReimbursement"("reviewerId", "status");

ALTER TABLE "Notification"
  ADD COLUMN "certificationReimbursementId" TEXT;

ALTER TABLE "Notification"
  ADD CONSTRAINT "Notification_certificationReimbursementId_fkey"
  FOREIGN KEY ("certificationReimbursementId")
  REFERENCES "CertificationReimbursement"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "Notification_certificationReimbursementId_idx"
  ON "Notification"("certificationReimbursementId");

-- Certification reimbursement permissions.
INSERT INTO "Permission" ("id", "key", "description")
VALUES
  (gen_random_uuid()::text, 'reimbursements.create', 'Create certification reimbursement requests'),
  (gen_random_uuid()::text, 'reimbursements.read',   'View certification reimbursement requests'),
  (gen_random_uuid()::text, 'reimbursements.review', 'Review certification reimbursement requests'),
  (gen_random_uuid()::text, 'reimbursements.mark-paid', 'Mark approved certification reimbursements as paid')
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT role."id", permission."id"
FROM (VALUES
  ('ADMIN', 'reimbursements.create'),
  ('ADMIN', 'reimbursements.read'),
  ('ADMIN', 'reimbursements.review'),
  ('ADMIN', 'reimbursements.mark-paid'),
  ('EMPLOYEE', 'reimbursements.create'),
  ('EMPLOYEE', 'reimbursements.read'),
  ('LEARNING_AND_DEVELOPMENT', 'reimbursements.read'),
  ('LEARNING_AND_DEVELOPMENT', 'reimbursements.review'),
  ('LEARNING_AND_DEVELOPMENT', 'reimbursements.mark-paid'),
  ('LEARNING_DEVELOPMENT', 'reimbursements.read'),
  ('LEARNING_DEVELOPMENT', 'reimbursements.review'),
  ('LEARNING_DEVELOPMENT', 'reimbursements.mark-paid')
) AS matrix(role_name, permission_key)
JOIN "Role" role ON role."name" = matrix.role_name
JOIN "Permission" permission ON permission."key" = matrix.permission_key
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
