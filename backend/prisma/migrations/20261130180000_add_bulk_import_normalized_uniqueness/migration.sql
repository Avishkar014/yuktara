-- Additive protections for the bulk-import core. These guards preserve every
-- existing row: if legacy duplicates exist, the migration aborts before adding
-- either index and requires a deliberate, separately approved data cleanup.
--
-- The import normalizes comparisons case-insensitively, so lower(name) is the
-- database-level definition of duplicate used for both catalog skills and an
-- employee's certifications.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "Skill"
    GROUP BY lower("name")
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION
      'Cannot add Skill normalized-name uniqueness: duplicate Skill names exist';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM "Certification"
    GROUP BY "employeeId", lower("name")
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION
      'Cannot add Certification normalized-name uniqueness: duplicate certifications exist';
  END IF;
END $$;

CREATE UNIQUE INDEX "Skill_lower_name_key"
  ON "Skill"(lower("name"));

CREATE UNIQUE INDEX "Certification_employeeId_lower_name_key"
  ON "Certification"("employeeId", lower("name"));
