-- Add a least-privilege self-service permission and grant it to the existing
-- EMPLOYEE role. Idempotent and additive; does not alter existing user data.
INSERT INTO "Permission" ("id", "key", "description")
VALUES (gen_random_uuid()::text, 'employees.update.own', 'employees.update.own')
ON CONFLICT ("key") DO NOTHING;

-- Resource Managers are the operational employee managers defined by the BRD.
INSERT INTO "Permission" ("id", "key", "description")
VALUES (gen_random_uuid()::text, 'employees.manage', 'employees.manage')
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT role."id", permission."id"
FROM "Role" role
JOIN "Permission" permission ON permission."key" = 'employees.update.own'
WHERE role."name" = 'EMPLOYEE'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT role."id", permission."id"
FROM "Role" role
JOIN "Permission" permission ON permission."key" = 'employees.manage'
WHERE role."name" = 'RESOURCE_MANAGER'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
