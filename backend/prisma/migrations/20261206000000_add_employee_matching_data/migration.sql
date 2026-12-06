-- Additive employee matching data for domain experience, preferences and
-- resource-request domain requirements. No existing rows are modified.

CREATE TABLE "EmployeeDomainExperience" (
    "id" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "domain" TEXT NOT NULL,
    "yearsOfExperience" INTEGER NOT NULL,
    "evidenceProjectReference" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "EmployeeDomainExperience_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "EmployeePreference" (
    "id" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "preferredLocations" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "preferredWorkModes" "WorkMode"[] DEFAULT ARRAY[]::"WorkMode"[],
    "preferredDomains" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "preferredRoles" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "EmployeePreference_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "EmployeeDomainExperience"
  ADD CONSTRAINT "EmployeeDomainExperience_employeeId_fkey"
  FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "EmployeePreference"
  ADD CONSTRAINT "EmployeePreference_employeeId_fkey"
  FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE UNIQUE INDEX "EmployeeDomainExperience_employeeId_domain_key"
  ON "EmployeeDomainExperience"("employeeId", "domain");
CREATE INDEX "EmployeeDomainExperience_employeeId_domain_idx"
  ON "EmployeeDomainExperience"("employeeId", "domain");
CREATE UNIQUE INDEX "EmployeePreference_employeeId_key"
  ON "EmployeePreference"("employeeId");

CREATE UNIQUE INDEX "EmployeeDomainExperience_employeeId_lower_domain_key"
  ON "EmployeeDomainExperience"("employeeId", lower("domain"));

ALTER TABLE "ResourceRequest"
  ADD COLUMN "requiredDomain" TEXT,
  ADD COLUMN "preferredDomains" TEXT[] DEFAULT ARRAY[]::TEXT[];
