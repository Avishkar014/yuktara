-- Add administrator-only user administration and the canonical BRD L&D role.
-- This migration is additive and does not modify existing user role assignments.

INSERT INTO "Permission" ("id", "key", "description")
VALUES (gen_random_uuid()::text, 'users.manage', 'Manage user roles and account status')
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "Permission" ("id", "key", "description")
VALUES (gen_random_uuid()::text, 'allocations.initiate', 'Initiate employee allocations')
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "Role" ("id", "name", "description")
VALUES (
  gen_random_uuid()::text,
  'LEARNING_AND_DEVELOPMENT',
  'Learning and Development stakeholder role'
)
ON CONFLICT ("name") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT role."id", permission."id"
FROM "Role" role
JOIN "Permission" permission
  ON permission."key" IN ('employees.read.all', 'skills.read', 'skills.manage')
WHERE role."name" = 'LEARNING_AND_DEVELOPMENT'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT role."id", permission."id"
FROM "Role" role
JOIN "Permission" permission ON permission."key" = 'allocations.initiate'
WHERE role."name" IN ('PROJECT_MANAGER', 'RESOURCE_MANAGER', 'ADMIN')
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT role."id", permission."id"
FROM "Role" role
JOIN "Permission" permission ON permission."key" = 'users.manage'
WHERE role."name" = 'ADMIN'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
