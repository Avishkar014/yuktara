-- Additive only: adds a nullable career-interests column to Employee.
-- No existing rows are modified, deleted, or backfilled.
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "careerInterests" TEXT;
