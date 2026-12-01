-- Add allocation lifecycle notifications without changing existing records.
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'ALLOCATION_CREATED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'ALLOCATION_UPDATED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'ALLOCATION_CANCELLED';

ALTER TABLE "Notification"
  ADD COLUMN IF NOT EXISTS "allocationHistoryId" TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'Notification_allocationHistoryId_fkey'
  ) THEN
    ALTER TABLE "Notification"
      ADD CONSTRAINT "Notification_allocationHistoryId_fkey"
      FOREIGN KEY ("allocationHistoryId") REFERENCES "AllocationHistory"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "Notification_allocationHistoryId_userId_type_key"
  ON "Notification"("allocationHistoryId", "userId", "type");
