-- Baseline for the database that existed before Prisma Migrate history was introduced.
-- This migration is marked applied on the existing database and is used only to
-- reconstruct the original schema on a new environment.

CREATE SCHEMA IF NOT EXISTS "public";

CREATE TYPE "WorkMode" AS ENUM ('ON_SITE', 'HYBRID', 'REMOTE');
CREATE TYPE "Shift" AS ENUM ('MORNING', 'AFTERNOON', 'NIGHT');
CREATE TYPE "RequestStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'FULFILLED', 'CANCELLED', 'EXPIRED');
CREATE TYPE "AllocationStatus" AS ENUM ('PENDING', 'CONFIRMED', 'RELEASED', 'CANCELLED');
CREATE TYPE "CertificationLevel" AS ENUM ('INTERNAL', 'PROFESSIONAL', 'VENDOR', 'ACADEMIC');

CREATE TABLE "ResourceRequest" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "requesterId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "headcount" INTEGER NOT NULL,
    "experienceRange" TEXT,
    "allocationPercentage" DOUBLE PRECISION NOT NULL DEFAULT 100,
    "dateRangeStart" TIMESTAMP(3) NOT NULL,
    "dateRangeEnd" TIMESTAMP(3) NOT NULL,
    "workMode" "WorkMode" NOT NULL,
    "location" TEXT NOT NULL,
    "shift" "Shift",
    "priority" INTEGER NOT NULL DEFAULT 5,
    "billingStatus" TEXT,
    "businessJustification" TEXT,
    "status" "RequestStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ResourceRequest_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ResourceRequestSkill" (
    "id" TEXT NOT NULL,
    "skillId" TEXT NOT NULL,
    "mandatory" BOOLEAN NOT NULL,
    "minimumProficiency" INTEGER NOT NULL,
    "resourceRequestId" TEXT NOT NULL,
    CONSTRAINT "ResourceRequestSkill_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Employee" (
    "id" TEXT NOT NULL,
    "employeeNumber" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "title" TEXT,
    "workMode" "WorkMode" NOT NULL,
    "shift" "Shift",
    "location" TEXT,
    "availabilityPercentage" DOUBLE PRECISION NOT NULL DEFAULT 100,
    "hireDate" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL,
    "currentAllocationId" TEXT,
    CONSTRAINT "Employee_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Allocation" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "resourceRequestId" TEXT,
    "allocationPercentage" DOUBLE PRECISION NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3),
    "notes" TEXT,
    "status" "AllocationStatus" NOT NULL DEFAULT 'CONFIRMED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Allocation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Project" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "customer" TEXT,
    CONSTRAINT "Project_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Skill" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    CONSTRAINT "Skill_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "EmployeeSkill" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "skillId" TEXT NOT NULL,
    "proficiencyLevel" INTEGER NOT NULL,
    "yearsOfExperience" INTEGER,
    "primarySkill" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "EmployeeSkill_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Certification" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "issuingOrganization" TEXT,
    "issueDate" TIMESTAMP(3) NOT NULL,
    "expiryDate" TIMESTAMP(3) NOT NULL,
    "level" TEXT,
    "status" TEXT NOT NULL,
    "notes" TEXT,
    CONSTRAINT "Certification_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "beforeValue" TEXT,
    "afterValue" TEXT,
    "actorId" TEXT,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "_AuditLogEntries" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,
    CONSTRAINT "_AuditLogEntries_AB_pkey" PRIMARY KEY ("A","B")
);

CREATE INDEX "ResourceRequest_projectId_idx" ON "ResourceRequest"("projectId");
CREATE INDEX "ResourceRequest_status_idx" ON "ResourceRequest"("status");
CREATE INDEX "ResourceRequest_priority_idx" ON "ResourceRequest"("priority");
CREATE INDEX "ResourceRequestSkill_resourceRequestId_idx" ON "ResourceRequestSkill"("resourceRequestId");
CREATE INDEX "ResourceRequestSkill_skillId_idx" ON "ResourceRequestSkill"("skillId");
CREATE UNIQUE INDEX "Employee_employeeNumber_key" ON "Employee"("employeeNumber");
CREATE UNIQUE INDEX "Employee_email_key" ON "Employee"("email");
CREATE UNIQUE INDEX "Employee_phone_key" ON "Employee"("phone");
CREATE UNIQUE INDEX "Employee_currentAllocationId_key" ON "Employee"("currentAllocationId");
CREATE UNIQUE INDEX "EmployeeSkill_employeeId_skillId_key" ON "EmployeeSkill"("employeeId","skillId");
CREATE INDEX "_AuditLogEntries_B_index" ON "_AuditLogEntries"("B");

ALTER TABLE "ResourceRequest" ADD CONSTRAINT "ResourceRequest_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ResourceRequestSkill" ADD CONSTRAINT "ResourceRequestSkill_resourceRequestId_fkey" FOREIGN KEY ("resourceRequestId") REFERENCES "ResourceRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ResourceRequestSkill" ADD CONSTRAINT "ResourceRequestSkill_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Employee" ADD CONSTRAINT "Employee_currentAllocationId_fkey" FOREIGN KEY ("currentAllocationId") REFERENCES "Allocation"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Allocation" ADD CONSTRAINT "Allocation_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Allocation" ADD CONSTRAINT "Allocation_resourceRequestId_fkey" FOREIGN KEY ("resourceRequestId") REFERENCES "ResourceRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "EmployeeSkill" ADD CONSTRAINT "EmployeeSkill_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EmployeeSkill" ADD CONSTRAINT "EmployeeSkill_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Certification" ADD CONSTRAINT "Certification_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "_AuditLogEntries" ADD CONSTRAINT "_AuditLogEntries_A_fkey" FOREIGN KEY ("A") REFERENCES "Allocation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "_AuditLogEntries" ADD CONSTRAINT "_AuditLogEntries_B_fkey" FOREIGN KEY ("B") REFERENCES "AuditLog"("id") ON DELETE CASCADE ON UPDATE CASCADE;
