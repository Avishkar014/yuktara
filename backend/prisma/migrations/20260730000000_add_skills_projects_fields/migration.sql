-- Extend existing Skills and Projects with repository metadata used by the UI.

ALTER TABLE "Skill"
  ADD COLUMN "category" TEXT NOT NULL DEFAULT 'Technical',
  ADD COLUMN "levelScale" TEXT NOT NULL DEFAULT '1-5';

ALTER TABLE "Project"
  ADD COLUMN "code" TEXT,
  ADD COLUMN "description" TEXT,
  ADD COLUMN "startDate" TIMESTAMP(3),
  ADD COLUMN "endDate" TIMESTAMP(3),
  ADD COLUMN "status" TEXT NOT NULL DEFAULT 'ACTIVE';

CREATE UNIQUE INDEX "Project_code_key" ON "Project"("code");
