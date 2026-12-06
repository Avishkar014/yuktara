-- Additive L&D skill-gap and learning-recommendation workflow.
-- Existing employee skills, projects, resource requests, notifications, and
-- audit records are not rewritten or backfilled.

CREATE TYPE "SkillGapSeverity" AS ENUM (
  'LOW',
  'MEDIUM',
  'HIGH'
);

CREATE TYPE "LearningRecommendationStatus" AS ENUM (
  'RECOMMENDED',
  'ACCEPTED',
  'IN_PROGRESS',
  'COMPLETED',
  'DISMISSED'
);

ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'LEARNING_RECOMMENDATION_CREATED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'LEARNING_RECOMMENDATION_STATUS_UPDATED';

CREATE TABLE "LearningRecommendation" (
  "id" TEXT NOT NULL,
  "employeeId" TEXT NOT NULL,
  "skillId" TEXT NOT NULL,
  "currentProficiency" INTEGER NOT NULL,
  "targetProficiency" INTEGER NOT NULL,
  "recommendedActivity" TEXT NOT NULL,
  "provider" TEXT NOT NULL,
  "resourceUrl" TEXT,
  "estimatedHours" INTEGER NOT NULL,
  "priority" INTEGER NOT NULL DEFAULT 3,
  "progressPercentage" INTEGER NOT NULL DEFAULT 0,
  "status" "LearningRecommendationStatus" NOT NULL DEFAULT 'RECOMMENDED',
  "targetCompletionDate" TIMESTAMP(3),
  "gapSeverity" "SkillGapSeverity" NOT NULL,
  "gapExplanation" TEXT NOT NULL,
  "sourceResourceRequestId" TEXT,
  "assignedById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "LearningRecommendation_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "LearningRecommendation"
  ADD CONSTRAINT "LearningRecommendation_currentProficiency_check"
  CHECK ("currentProficiency" BETWEEN 0 AND 5);

ALTER TABLE "LearningRecommendation"
  ADD CONSTRAINT "LearningRecommendation_targetProficiency_check"
  CHECK ("targetProficiency" BETWEEN 1 AND 5);

ALTER TABLE "LearningRecommendation"
  ADD CONSTRAINT "LearningRecommendation_estimatedHours_check"
  CHECK ("estimatedHours" > 0);

ALTER TABLE "LearningRecommendation"
  ADD CONSTRAINT "LearningRecommendation_priority_check"
  CHECK ("priority" BETWEEN 1 AND 5);

ALTER TABLE "LearningRecommendation"
  ADD CONSTRAINT "LearningRecommendation_progressPercentage_check"
  CHECK ("progressPercentage" BETWEEN 0 AND 100);

ALTER TABLE "LearningRecommendation"
  ADD CONSTRAINT "LearningRecommendation_employeeId_fkey"
  FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "LearningRecommendation"
  ADD CONSTRAINT "LearningRecommendation_skillId_fkey"
  FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "LearningRecommendation"
  ADD CONSTRAINT "LearningRecommendation_assignedById_fkey"
  FOREIGN KEY ("assignedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "LearningRecommendation"
  ADD CONSTRAINT "LearningRecommendation_sourceResourceRequestId_fkey"
  FOREIGN KEY ("sourceResourceRequestId") REFERENCES "ResourceRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "LearningRecommendation_employeeId_status_idx"
  ON "LearningRecommendation"("employeeId", "status");
CREATE INDEX "LearningRecommendation_skillId_status_idx"
  ON "LearningRecommendation"("skillId", "status");
CREATE INDEX "LearningRecommendation_assignedById_idx"
  ON "LearningRecommendation"("assignedById");
CREATE INDEX "LearningRecommendation_sourceResourceRequestId_idx"
  ON "LearningRecommendation"("sourceResourceRequestId");

-- A new recommendation may be created after a prior recommendation reaches a
-- terminal state, but active recommendations remain unique per employee/skill.
CREATE UNIQUE INDEX "LearningRecommendation_employeeId_skillId_active_key"
  ON "LearningRecommendation"("employeeId", "skillId")
  WHERE "status" IN ('RECOMMENDED', 'ACCEPTED', 'IN_PROGRESS');

ALTER TABLE "Notification"
  ADD COLUMN "learningRecommendationId" TEXT;

ALTER TABLE "Notification"
  ADD CONSTRAINT "Notification_learningRecommendationId_fkey"
  FOREIGN KEY ("learningRecommendationId")
  REFERENCES "LearningRecommendation"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "Notification_learningRecommendationId_idx"
  ON "Notification"("learningRecommendationId");

-- Learning recommendation permissions.
INSERT INTO "Permission" ("id", "key", "description")
VALUES
  (gen_random_uuid()::text, 'learning.recommendations.read', 'View learning recommendations and skill-gap analysis'),
  (gen_random_uuid()::text, 'learning.recommendations.manage', 'Create and assign learning recommendations'),
  (gen_random_uuid()::text, 'learning.recommendations.update-own', 'Update owned learning recommendation status')
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT role."id", permission."id"
FROM (VALUES
  ('ADMIN', 'learning.recommendations.read'),
  ('ADMIN', 'learning.recommendations.manage'),
  ('ADMIN', 'learning.recommendations.update-own'),
  ('EMPLOYEE', 'learning.recommendations.update-own'),
  ('LEARNING_AND_DEVELOPMENT', 'learning.recommendations.read'),
  ('LEARNING_AND_DEVELOPMENT', 'learning.recommendations.manage'),
  ('LEARNING_DEVELOPMENT', 'learning.recommendations.read'),
  ('LEARNING_DEVELOPMENT', 'learning.recommendations.manage')
) AS matrix(role_name, permission_key)
JOIN "Role" role ON role."name" = matrix.role_name
JOIN "Permission" permission ON permission."key" = matrix.permission_key
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
