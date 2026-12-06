require('dotenv/config');
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const bcrypt = require('bcryptjs');

const email = process.env.ADMIN_EMAIL;
const password = process.env.ADMIN_PASSWORD;
const displayName = process.env.ADMIN_DISPLAY_NAME;

if (!email || !password || !displayName) {
  console.error('ADMIN_EMAIL, ADMIN_PASSWORD, and ADMIN_DISPLAY_NAME are required.');
  process.exit(1);
}

if (password.length < 12) {
  console.error('ADMIN_PASSWORD must contain at least 12 characters.');
  process.exit(1);
}

const permissions = [
  'employees.read.all',
  'employees.read.own',
  'employees.update.own',
  'employees.manage',
  'skills.read',
  'skills.manage',
  'requests.read',
  'requests.manage',
  'requests.approve',
  'allocations.read',
  'allocations.initiate',
  'allocations.manage',
  'projects.read',
  'projects.manage',
  'analytics.read',
  'audit.read',
  'users.manage',
  'reimbursements.create',
  'reimbursements.read',
  'reimbursements.review',
  'reimbursements.mark-paid',
];

const rolePermissions = {
  EMPLOYEE: [
    'employees.read.own',
    'employees.update.own',
    'skills.read',
    'requests.read',
    'allocations.read',
    'reimbursements.create',
    'reimbursements.read',
  ],
  PROJECT_MANAGER: [
    'employees.read.all',
    'skills.read',
    'requests.read',
    'requests.manage',
    'allocations.read',
    'allocations.initiate',
    'projects.read',
    'projects.manage',
  ],
  RESOURCE_MANAGER: [
    'employees.read.all',
    'employees.manage',
    'skills.read',
    'requests.read',
    'requests.approve',
    'allocations.read',
    'allocations.initiate',
    'allocations.manage',
    'projects.read',
    'projects.manage',
    'analytics.read',
  ],
  LEARNING_DEVELOPMENT: [
    'employees.read.all',
    'skills.read',
    'skills.manage',
    'reimbursements.read',
    'reimbursements.review',
    'reimbursements.mark-paid',
  ],
  LEARNING_AND_DEVELOPMENT: [
    'employees.read.all',
    'skills.read',
    'skills.manage',
    'reimbursements.read',
    'reimbursements.review',
    'reimbursements.mark-paid',
  ],
  ADMIN: permissions,
};

async function main() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  const prisma = new PrismaClient({ adapter });

  try {
    const permissionRows = await Promise.all(
      permissions.map((key) =>
        prisma.permission.upsert({
          where: { key },
          update: {},
          create: { key, description: key },
        }),
      ),
    );
    const permissionByKey = Object.fromEntries(
      permissionRows.map((permission) => [permission.key, permission.id]),
    );
    const roles = {};

    for (const [name, permissionKeys] of Object.entries(rolePermissions)) {
      const role = await prisma.role.upsert({
        where: { name },
        update: {},
        create: { name, description: `${name} platform role` },
      });
      roles[name] = role;
      await prisma.rolePermission.createMany({
        data: permissionKeys.map((key) => ({
          roleId: role.id,
          permissionId: permissionByKey[key],
        })),
        skipDuplicates: true,
      });
    }
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await prisma.user.upsert({
      where: { email: email.trim().toLowerCase() },
      update: { passwordHash, displayName, status: 'ACTIVE' },
      create: {
        email: email.trim().toLowerCase(),
        passwordHash,
        displayName,
        status: 'ACTIVE',
      },
    });
    await prisma.userRole.upsert({
      where: {
        userId_roleId: { userId: user.id, roleId: roles.ADMIN.id },
      },
      update: {},
      create: { userId: user.id, roleId: roles.ADMIN.id },
    });
    console.log(`Administrator account prepared for ${user.email}.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
