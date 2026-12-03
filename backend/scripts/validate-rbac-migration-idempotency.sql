-- Direct double-execution idempotency test for the corrective RBAC migration
-- 20261202000000_seed_complete_rbac_configuration.
--
-- Run from backend/scripts/ against a DISPOSABLE database only, e.g.:
--   psql "<disposable-connection-string>" -v ON_ERROR_STOP=1 \
--        -f validate-rbac-migration-idempotency.sql
--
-- The whole test runs in one transaction and ends with ROLLBACK, so no test
-- data persists. With ON_ERROR_STOP=1 a failed assertion aborts psql and the
-- open transaction is rolled back by the server on disconnect.
--
-- This is NOT a `prisma migrate deploy` test: the migration SQL file is
-- executed directly, twice, via \ir (path relative to this script's folder).

\set ON_ERROR_STOP on

BEGIN;

-- ---------------------------------------------------------------------------
-- 0. Uniquely named custom fixtures (role, permission, grant, user, user-role)
--    created BEFORE the initial state capture, so they count as pre-existing.
-- ---------------------------------------------------------------------------
CREATE TEMP TABLE _fixture ON COMMIT DROP AS
SELECT
  'RBAC_TEST_ROLE_' || gen_random_uuid()::text       AS role_name,
  'rbac.test.perm.' || gen_random_uuid()::text       AS permission_key,
  'rbac-test-' || gen_random_uuid()::text || '@example.invalid' AS user_email;

INSERT INTO "Role" ("id", "name", "description")
SELECT gen_random_uuid()::text, role_name, 'Custom test role description - must survive'
FROM _fixture;

INSERT INTO "Permission" ("id", "key", "description")
SELECT gen_random_uuid()::text, permission_key, 'Custom test permission description - must survive'
FROM _fixture;

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM _fixture f
JOIN "Role" r ON r."name" = f.role_name
JOIN "Permission" p ON p."key" = f.permission_key;

INSERT INTO "User" ("id", "email", "passwordHash", "displayName", "status", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, user_email, 'not-a-real-hash-test-fixture', 'RBAC Idempotency Test User', 'ACTIVE', now(), now()
FROM _fixture;

INSERT INTO "UserRole" ("userId", "roleId", "assignedAt")
SELECT u."id", r."id", now()
FROM _fixture f
JOIN "User" u ON u."email" = f.user_email
JOIN "Role" r ON r."name" = f.role_name;

-- Also give the fixture user a canonical-role assignment if ADMIN exists,
-- so UserRole preservation is exercised against a seeded role too.
INSERT INTO "UserRole" ("userId", "roleId", "assignedAt")
SELECT u."id", r."id", now()
FROM _fixture f
JOIN "User" u ON u."email" = f.user_email
JOIN "Role" r ON r."name" = 'ADMIN'
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------------
-- 1. Capture initial state (before first execution).
-- ---------------------------------------------------------------------------
CREATE TEMP TABLE _role_before ON COMMIT DROP AS
SELECT "id", "name", "description" FROM "Role";

CREATE TEMP TABLE _perm_before ON COMMIT DROP AS
SELECT "id", "key", "description" FROM "Permission";

CREATE TEMP TABLE _rp_before ON COMMIT DROP AS
SELECT "roleId", "permissionId" FROM "RolePermission";

CREATE TEMP TABLE _user_before ON COMMIT DROP AS
SELECT "id", "email", "passwordHash", "displayName", "status", "employeeId",
       "lastLoginAt", "createdAt", "updatedAt"
FROM "User";

CREATE TEMP TABLE _ur_before ON COMMIT DROP AS
SELECT "userId", "roleId", "assignedAt" FROM "UserRole";

-- ---------------------------------------------------------------------------
-- 2. First direct execution of the migration SQL.
-- ---------------------------------------------------------------------------
\ir ../prisma/migrations/20261202000000_seed_complete_rbac_configuration/migration.sql

CREATE TEMP TABLE _role_first ON COMMIT DROP AS
SELECT "id", "name", "description" FROM "Role";

CREATE TEMP TABLE _perm_first ON COMMIT DROP AS
SELECT "id", "key", "description" FROM "Permission";

CREATE TEMP TABLE _rp_first ON COMMIT DROP AS
SELECT "roleId", "permissionId" FROM "RolePermission";

CREATE TEMP TABLE _user_first ON COMMIT DROP AS
SELECT "id", "email", "passwordHash", "displayName", "status", "employeeId",
       "lastLoginAt", "createdAt", "updatedAt"
FROM "User";

CREATE TEMP TABLE _ur_first ON COMMIT DROP AS
SELECT "userId", "roleId", "assignedAt" FROM "UserRole";

-- ---------------------------------------------------------------------------
-- 3. Assert first execution preserved every pre-existing row unchanged.
--    (before EXCEPT first) must be empty for each table: nothing removed,
--    nothing modified.
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT * FROM _role_before EXCEPT SELECT * FROM _role_first) THEN
    RAISE EXCEPTION 'FAIL: first execution removed or modified a pre-existing Role row';
  END IF;
  IF EXISTS (SELECT * FROM _perm_before EXCEPT SELECT * FROM _perm_first) THEN
    RAISE EXCEPTION 'FAIL: first execution removed or modified a pre-existing Permission row';
  END IF;
  IF EXISTS (SELECT * FROM _rp_before EXCEPT SELECT * FROM _rp_first) THEN
    RAISE EXCEPTION 'FAIL: first execution removed a pre-existing RolePermission grant';
  END IF;
  IF EXISTS (SELECT * FROM _user_before EXCEPT SELECT * FROM _user_first) THEN
    RAISE EXCEPTION 'FAIL: first execution removed or modified a pre-existing User row';
  END IF;
  IF EXISTS (SELECT * FROM _ur_before EXCEPT SELECT * FROM _ur_first) THEN
    RAISE EXCEPTION 'FAIL: first execution removed or modified a pre-existing UserRole row';
  END IF;
END $$;

-- Explicit fixture preservation checks (descriptions and grant intact).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM "Role" r
    JOIN _fixture f ON f.role_name = r."name"
    WHERE r."name" = f.role_name
      AND "description" = 'Custom test role description - must survive'
  ) THEN
    RAISE EXCEPTION 'FAIL: custom test role or its description was altered';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM "Permission" p
    JOIN _fixture f ON f.permission_key = p."key"
    WHERE p."key" = f.permission_key
      AND "description" = 'Custom test permission description - must survive'
  ) THEN
    RAISE EXCEPTION 'FAIL: custom test permission or its description was altered';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM "RolePermission" rp
    JOIN "Role" r ON r."id" = rp."roleId"
    JOIN "Permission" p ON p."id" = rp."permissionId"
    JOIN _fixture f ON f.role_name = r."name" AND f.permission_key = p."key"
    WHERE r."name" = f.role_name AND p."key" = f.permission_key
  ) THEN
    RAISE EXCEPTION 'FAIL: custom test grant was removed';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM "UserRole" ur
    JOIN "User" u ON u."id" = ur."userId"
    JOIN "Role" r ON r."id" = ur."roleId"
    JOIN _fixture f ON f.user_email = u."email" AND f.role_name = r."name"
    WHERE u."email" = f.user_email AND r."name" = f.role_name
  ) THEN
    RAISE EXCEPTION 'FAIL: fixture user-role assignment was removed';
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 4. Assert canonical completeness after the first execution.
-- ---------------------------------------------------------------------------
CREATE TEMP TABLE _expected_matrix (role_name text, permission_key text) ON COMMIT DROP;
INSERT INTO _expected_matrix VALUES
  ('ADMIN', 'employees.read.all'),
  ('ADMIN', 'employees.read.own'),
  ('ADMIN', 'employees.update.own'),
  ('ADMIN', 'employees.manage'),
  ('ADMIN', 'skills.read'),
  ('ADMIN', 'skills.manage'),
  ('ADMIN', 'requests.read'),
  ('ADMIN', 'requests.manage'),
  ('ADMIN', 'requests.approve'),
  ('ADMIN', 'allocations.read'),
  ('ADMIN', 'allocations.initiate'),
  ('ADMIN', 'allocations.manage'),
  ('ADMIN', 'projects.read'),
  ('ADMIN', 'projects.manage'),
  ('ADMIN', 'analytics.read'),
  ('ADMIN', 'audit.read'),
  ('ADMIN', 'users.manage'),
  ('PROJECT_MANAGER', 'employees.read.all'),
  ('PROJECT_MANAGER', 'skills.read'),
  ('PROJECT_MANAGER', 'requests.read'),
  ('PROJECT_MANAGER', 'requests.manage'),
  ('PROJECT_MANAGER', 'allocations.read'),
  ('PROJECT_MANAGER', 'allocations.initiate'),
  ('PROJECT_MANAGER', 'projects.read'),
  ('PROJECT_MANAGER', 'projects.manage'),
  ('RESOURCE_MANAGER', 'employees.read.all'),
  ('RESOURCE_MANAGER', 'employees.manage'),
  ('RESOURCE_MANAGER', 'skills.read'),
  ('RESOURCE_MANAGER', 'requests.read'),
  ('RESOURCE_MANAGER', 'requests.approve'),
  ('RESOURCE_MANAGER', 'allocations.read'),
  ('RESOURCE_MANAGER', 'allocations.initiate'),
  ('RESOURCE_MANAGER', 'allocations.manage'),
  ('RESOURCE_MANAGER', 'projects.read'),
  ('RESOURCE_MANAGER', 'projects.manage'),
  ('RESOURCE_MANAGER', 'analytics.read'),
  ('EMPLOYEE', 'employees.read.own'),
  ('EMPLOYEE', 'employees.update.own'),
  ('EMPLOYEE', 'skills.read'),
  ('EMPLOYEE', 'requests.read'),
  ('EMPLOYEE', 'allocations.read'),
  ('LEARNING_AND_DEVELOPMENT', 'employees.read.all'),
  ('LEARNING_AND_DEVELOPMENT', 'skills.read'),
  ('LEARNING_AND_DEVELOPMENT', 'skills.manage'),
  ('LEARNING_DEVELOPMENT', 'employees.read.all'),
  ('LEARNING_DEVELOPMENT', 'skills.read'),
  ('LEARNING_DEVELOPMENT', 'skills.manage');

DO $$
DECLARE
  missing integer;
  role_count integer;
  perm_count integer;
BEGIN
  SELECT count(*) INTO role_count
  FROM "Role"
  WHERE "name" IN ('ADMIN', 'PROJECT_MANAGER', 'RESOURCE_MANAGER', 'EMPLOYEE',
                   'LEARNING_AND_DEVELOPMENT', 'LEARNING_DEVELOPMENT');
  IF role_count <> 6 THEN
    RAISE EXCEPTION 'FAIL: expected 6 canonical roles, found %', role_count;
  END IF;

  SELECT count(*) INTO perm_count
  FROM "Permission"
  WHERE "key" IN (SELECT DISTINCT permission_key FROM _expected_matrix);
  IF perm_count <> 17 THEN
    RAISE EXCEPTION 'FAIL: expected 17 canonical permissions, found %', perm_count;
  END IF;

  SELECT count(*) INTO missing
  FROM _expected_matrix m
  WHERE NOT EXISTS (
    SELECT 1
    FROM "RolePermission" rp
    JOIN "Role" r ON r."id" = rp."roleId"
    JOIN "Permission" p ON p."id" = rp."permissionId"
    WHERE r."name" = m.role_name AND p."key" = m.permission_key
  );
  IF missing <> 0 THEN
    RAISE EXCEPTION 'FAIL: % of 47 canonical mappings are missing', missing;
  END IF;

  IF EXISTS (
    SELECT "roleId", "permissionId"
    FROM "RolePermission"
    GROUP BY "roleId", "permissionId"
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'FAIL: duplicate role-permission pairs exist';
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 5. Second direct execution of the same migration SQL.
-- ---------------------------------------------------------------------------
\ir ../prisma/migrations/20261202000000_seed_complete_rbac_configuration/migration.sql

-- ---------------------------------------------------------------------------
-- 6. Assert the second execution changed nothing: first vs second state must
--    be identical in BOTH directions for every captured table.
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    (SELECT "id", "name", "description" FROM "Role" EXCEPT SELECT * FROM _role_first)
    UNION ALL
    (SELECT * FROM _role_first EXCEPT SELECT "id", "name", "description" FROM "Role")
  ) THEN
    RAISE EXCEPTION 'FAIL: second execution changed Role state';
  END IF;

  IF EXISTS (
    (SELECT "id", "key", "description" FROM "Permission" EXCEPT SELECT * FROM _perm_first)
    UNION ALL
    (SELECT * FROM _perm_first EXCEPT SELECT "id", "key", "description" FROM "Permission")
  ) THEN
    RAISE EXCEPTION 'FAIL: second execution changed Permission state';
  END IF;

  IF EXISTS (
    (SELECT "roleId", "permissionId" FROM "RolePermission" EXCEPT SELECT * FROM _rp_first)
    UNION ALL
    (SELECT * FROM _rp_first EXCEPT SELECT "roleId", "permissionId" FROM "RolePermission")
  ) THEN
    RAISE EXCEPTION 'FAIL: second execution changed RolePermission state';
  END IF;

  IF EXISTS (
    (SELECT "id", "email", "passwordHash", "displayName", "status", "employeeId",
            "lastLoginAt", "createdAt", "updatedAt"
     FROM "User" EXCEPT SELECT * FROM _user_first)
    UNION ALL
    (SELECT * FROM _user_first EXCEPT
     SELECT "id", "email", "passwordHash", "displayName", "status", "employeeId",
            "lastLoginAt", "createdAt", "updatedAt"
     FROM "User")
  ) THEN
    RAISE EXCEPTION 'FAIL: second execution changed User state';
  END IF;

  IF EXISTS (
    (SELECT "userId", "roleId", "assignedAt" FROM "UserRole" EXCEPT SELECT * FROM _ur_first)
    UNION ALL
    (SELECT * FROM _ur_first EXCEPT SELECT "userId", "roleId", "assignedAt" FROM "UserRole")
  ) THEN
    RAISE EXCEPTION 'FAIL: second execution changed UserRole state';
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 7. Summary + rollback of all test data.
-- ---------------------------------------------------------------------------
SELECT
  (SELECT count(*) FROM "Role")       AS total_roles,
  (SELECT count(*) FROM "Permission") AS total_permissions,
  (SELECT count(*) FROM "RolePermission") AS total_grants,
  (SELECT count(*) FROM "User")       AS total_users,
  'PASS: RBAC migration double-execution idempotency test' AS result;

ROLLBACK;
