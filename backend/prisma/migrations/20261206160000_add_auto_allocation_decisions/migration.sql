-- Persist Resource Manager auto-allocation confirmation decisions.
-- This migration is additive and does not modify existing allocation rows.

CREATE TABLE "AutoAllocationDecision" (
  "id" TEXT NOT NULL,
  "resourceRequestId" TEXT NOT NULL,
  "actorId" TEXT NOT NULL,
  "selectedEmployeeIds" TEXT[],
  "allocationIds" TEXT[],
  "candidateScores" JSONB NOT NULL,
  "requestedHeadcount" INTEGER NOT NULL,
  "remainingPositions" INTEGER NOT NULL,
  "createdAllocationCount" INTEGER NOT NULL,
  "unfilledPositions" INTEGER NOT NULL,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AutoAllocationDecision_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "AutoAllocationDecision"
  ADD CONSTRAINT "AutoAllocationDecision_requestedHeadcount_check"
  CHECK ("requestedHeadcount" > 0);

ALTER TABLE "AutoAllocationDecision"
  ADD CONSTRAINT "AutoAllocationDecision_remainingPositions_check"
  CHECK ("remainingPositions" >= 0);

ALTER TABLE "AutoAllocationDecision"
  ADD CONSTRAINT "AutoAllocationDecision_createdAllocationCount_check"
  CHECK ("createdAllocationCount" >= 0);

ALTER TABLE "AutoAllocationDecision"
  ADD CONSTRAINT "AutoAllocationDecision_unfilledPositions_check"
  CHECK ("unfilledPositions" >= 0);

CREATE INDEX "AutoAllocationDecision_resourceRequestId_createdAt_idx"
  ON "AutoAllocationDecision"("resourceRequestId", "createdAt");

CREATE INDEX "AutoAllocationDecision_actorId_createdAt_idx"
  ON "AutoAllocationDecision"("actorId", "createdAt");

ALTER TABLE "AutoAllocationDecision"
  ADD CONSTRAINT "AutoAllocationDecision_resourceRequestId_fkey"
  FOREIGN KEY ("resourceRequestId") REFERENCES "ResourceRequest"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AutoAllocationDecision"
  ADD CONSTRAINT "AutoAllocationDecision_actorId_fkey"
  FOREIGN KEY ("actorId") REFERENCES "User"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
