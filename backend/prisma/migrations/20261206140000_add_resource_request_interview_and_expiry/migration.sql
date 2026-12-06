-- Additive resource-request interview lifecycle and expiry support.

CREATE TYPE "InterviewStatus" AS ENUM (
  'NOT_REQUIRED',
  'PENDING',
  'SCHEDULED',
  'PASSED',
  'FAILED'
);

ALTER TABLE "ResourceRequest"
  ADD COLUMN "interviewRequired" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "interviewStatus" "InterviewStatus" NOT NULL DEFAULT 'NOT_REQUIRED',
  ADD COLUMN "interviewScheduledAt" TIMESTAMP(3),
  ADD COLUMN "interviewOutcome" TEXT;

ALTER TABLE "ResourceRequest"
  ADD CONSTRAINT "ResourceRequest_interviewOutcome_check"
  CHECK (
    "interviewOutcome" IS NULL OR length("interviewOutcome") <= 1000
  );

ALTER TABLE "ResourceRequest"
  ADD CONSTRAINT "ResourceRequest_interview_schedule_check"
  CHECK (
    ("interviewStatus" = 'SCHEDULED' AND "interviewScheduledAt" IS NOT NULL)
    OR ("interviewStatus" <> 'SCHEDULED' AND "interviewScheduledAt" IS NULL)
  );

ALTER TABLE "ApprovalHistory"
  ALTER COLUMN "actorId" DROP NOT NULL,
  DROP CONSTRAINT "ApprovalHistory_actorId_fkey";

ALTER TABLE "ApprovalHistory"
  ADD CONSTRAINT "ApprovalHistory_actorId_fkey"
  FOREIGN KEY ("actorId") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "ResourceRequest_status_expectedFulfillmentDate_idx"
  ON "ResourceRequest"("status", "expectedFulfillmentDate");

CREATE INDEX "ResourceRequest_status_dateRangeEnd_idx"
  ON "ResourceRequest"("status", "dateRangeEnd");
