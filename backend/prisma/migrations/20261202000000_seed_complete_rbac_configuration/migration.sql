-- Corrective RBAC seed: make the canonical role/permission configuration
-- complete on a fresh database without breaking existing installations.
--
-- Background: the earlier RBAC migrations grant permissions with
-- SELECT ... FROM "Role", which silently inserts nothing when the standard
-- roles/permissions do not exist yet (they were previously created only by
-- scripts/bootstrap-admin.js). This migration creates the missing canonical
-- roles, permissions, and role-permission mappings.
--
-- Safety properties:
--   * Idempotent: every insert uses ON CONFLICT DO NOTHING.
--   * Preserves existing role and permission descriptions (no UPDATE).
--   * Preserves all existing custom grants (no DELETE / UPDATE / TRUNCATE).
--   * Restores missing canonical mappings, including ones deliberately or
--     accidentally removed; canonical completeness is the goal.
--   * Never creates users and never touches "User" / "UserRole".
--   * Keeps the legacy LEARNING_DEVELOPMENT role with the same three grants
--     as LEARNING_AND_DEVELOPMENT; retiring it is a separate future change.
--
-- IDs are generated with gen_random_uuid()::text because Prisma UUID
-- defaults are client-side and the TEXT id columns have no database default.

-- 1. Canonical permissions (17).
INSERT INTO "Permission" ("id", "key", "description")
VALUES
  (gen_random_uuid()::text, 'employees.read.all',   'employees.read.all'),
  (gen_random_uuid()::text, 'employees.read.own',   'employees.read.own'),
  (gen_random_uuid()::text, 'employees.update.own', 'employees.update.own'),
  (gen_random_uuid()::text, 'employees.manage',     'employees.manage'),
  (gen_random_uuid()::text, 'skills.read',          'skills.read'),
  (gen_random_uuid()::text, 'skills.manage',        'skills.manage'),
  (gen_random_uuid()::text, 'requests.read',        'requests.read'),
  (gen_random_uuid()::text, 'requests.manage',      'requests.manage'),
  (gen_random_uuid()::text, 'requests.approve',     'requests.approve'),
  (gen_random_uuid()::text, 'allocations.read',     'allocations.read'),
  (gen_random_uuid()::text, 'allocations.initiate', 'Initiate employee allocations'),
  (gen_random_uuid()::text, 'allocations.manage',   'allocations.manage'),
  (gen_random_uuid()::text, 'projects.read',        'projects.read'),
  (gen_random_uuid()::text, 'projects.manage',      'projects.manage'),
  (gen_random_uuid()::text, 'analytics.read',       'analytics.read'),
  (gen_random_uuid()::text, 'audit.read',           'audit.read'),
  (gen_random_uuid()::text, 'users.manage',         'Manage user roles and account status')
ON CONFLICT ("key") DO NOTHING;

-- 2. Canonical roles (5) plus the legacy L&D role (1).
INSERT INTO "Role" ("id", "name", "description")
VALUES
  (gen_random_uuid()::text, 'ADMIN',                    'ADMIN platform role'),
  (gen_random_uuid()::text, 'PROJECT_MANAGER',          'PROJECT_MANAGER platform role'),
  (gen_random_uuid()::text, 'RESOURCE_MANAGER',         'RESOURCE_MANAGER platform role'),
  (gen_random_uuid()::text, 'EMPLOYEE',                 'EMPLOYEE platform role'),
  (gen_random_uuid()::text, 'LEARNING_AND_DEVELOPMENT', 'Learning and Development stakeholder role'),
  (gen_random_uuid()::text, 'LEARNING_DEVELOPMENT',     'LEARNING_DEVELOPMENT platform role')
ON CONFLICT ("name") DO NOTHING;

-- 3. Canonical role-permission matrix (47 mappings).
-- Mirrors backend/scripts/bootstrap-admin.js exactly.
INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT role."id", permission."id"
FROM (VALUES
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
  ('LEARNING_DEVELOPMENT', 'skills.manage')
) AS matrix(role_name, permission_key)
JOIN "Role" role ON role."name" = matrix.role_name
JOIN "Permission" permission ON permission."key" = matrix.permission_key
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
