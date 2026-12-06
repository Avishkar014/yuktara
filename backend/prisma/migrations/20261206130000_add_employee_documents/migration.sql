-- Additive employee resume/document metadata.
-- File contents are stored outside PostgreSQL through the document storage
-- abstraction and are never persisted in this table.

CREATE TYPE "EmployeeDocumentType" AS ENUM ('RESUME');

CREATE TABLE "EmployeeDocument" (
  "id" TEXT NOT NULL,
  "employeeId" TEXT NOT NULL,
  "originalFilename" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "fileSize" INTEGER NOT NULL,
  "storageKey" TEXT NOT NULL,
  "documentType" "EmployeeDocumentType" NOT NULL DEFAULT 'RESUME',
  "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EmployeeDocument_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "EmployeeDocument"
  ADD CONSTRAINT "EmployeeDocument_fileSize_check"
  CHECK ("fileSize" > 0 AND "fileSize" <= 5242880);

ALTER TABLE "EmployeeDocument"
  ADD CONSTRAINT "EmployeeDocument_mimeType_check"
  CHECK (
    "mimeType" IN (
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    )
  );

ALTER TABLE "EmployeeDocument"
  ADD CONSTRAINT "EmployeeDocument_employeeId_fkey"
  FOREIGN KEY ("employeeId") REFERENCES "Employee"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE UNIQUE INDEX "EmployeeDocument_storageKey_key"
  ON "EmployeeDocument"("storageKey");

CREATE UNIQUE INDEX "EmployeeDocument_employeeId_documentType_key"
  ON "EmployeeDocument"("employeeId", "documentType");

CREATE INDEX "EmployeeDocument_employeeId_uploadedAt_idx"
  ON "EmployeeDocument"("employeeId", "uploadedAt");
