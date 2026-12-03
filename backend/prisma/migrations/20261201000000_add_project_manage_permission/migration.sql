-- Add the project-management permission required by the BRD (Project Managers
-- create and edit projects) and grant it to the roles that manage projects.
-- Idempotent and additive; does not alter existing user data.
INSERT INTO "Permission" ("id", "key", "description")
VALUES (gen_random_uuid()::text, 'projects.manage', 'projects.manage')
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT role."id", permission."id"
FROM "Role" role
JOIN "Permission" permission ON permission."key" = 'projects.manage'
WHERE role."name" IN ('PROJECT_MANAGER', 'RESOURCE_MANAGER', 'ADMIN')
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
