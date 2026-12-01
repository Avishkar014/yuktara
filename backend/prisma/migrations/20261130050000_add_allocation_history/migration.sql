ALTER TABLE "ResourceRequest"
  ADD COLUMN "mandatoryCertificationName" TEXT;

ALTER TYPE "AllocationStatus" ADD VALUE IF NOT EXISTS 'COMPLETED';

CREATE TABLE "AllocationHistory" (
    "id" TEXT NOT NULL,
    "allocationId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "resourceRequestId" TEXT,
    "previousPercentage" DOUBLE PRECISION,
    "newPercentage" DOUBLE PRECISION,
    "previousStartDate" TIMESTAMP(3),
    "newStartDate" TIMESTAMP(3),
    "previousEndDate" TIMESTAMP(3),
    "newEndDate" TIMESTAMP(3),
    "previousStatus" "AllocationStatus",
    "newStatus" "AllocationStatus" NOT NULL,
    "reason" TEXT,
    "actorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AllocationHistory_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AllocationHistory_allocationId_createdAt_idx"
  ON "AllocationHistory"("allocationId", "createdAt");
CREATE INDEX "AllocationHistory_employeeId_createdAt_idx"
  ON "AllocationHistory"("employeeId", "createdAt");
CREATE INDEX "AllocationHistory_resourceRequestId_idx"
  ON "AllocationHistory"("resourceRequestId");

ALTER TABLE "AllocationHistory"
  ADD CONSTRAINT "AllocationHistory_allocationId_fkey"
  FOREIGN KEY ("allocationId") REFERENCES "Allocation"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AllocationHistory"
  ADD CONSTRAINT "AllocationHistory_employeeId_fkey"
  FOREIGN KEY ("employeeId") REFERENCES "Employee"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AllocationHistory"
  ADD CONSTRAINT "AllocationHistory_resourceRequestId_fkey"
  FOREIGN KEY ("resourceRequestId") REFERENCES "ResourceRequest"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AllocationHistory"
  ADD CONSTRAINT "AllocationHistory_actorId_fkey"
  FOREIGN KEY ("actorId") REFERENCES "User"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
