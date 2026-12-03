import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedUser } from '../auth/auth.types';
import { buildAuditRecord } from '../audit/audit-record';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async listUsers() {
    const users = await this.prisma.user.findMany({
      orderBy: [{ displayName: 'asc' }, { email: 'asc' }],
      select: {
        id: true,
        email: true,
        displayName: true,
        status: true,
        employeeId: true,
        lastLoginAt: true,
        createdAt: true,
        updatedAt: true,
        userRoles: {
          select: {
            assignedAt: true,
            role: {
              select: {
                id: true,
                name: true,
                description: true,
              },
            },
          },
        },
      },
    });

    return {
      data: users.map((user) => ({
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        status: user.status,
        employeeId: user.employeeId,
        lastLoginAt: user.lastLoginAt,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
        roles: user.userRoles.map((userRole) => ({
          id: userRole.role.id,
          name: userRole.role.name,
          description: userRole.role.description,
          assignedAt: userRole.assignedAt,
        })),
      })),
      total: users.length,
    };
  }

  async listRolesAndPermissions() {
    const [roles, permissions] = await this.prisma.$transaction([
      this.prisma.role.findMany({
        orderBy: { name: 'asc' },
        include: {
          rolePermissions: {
            include: { permission: true },
          },
        },
      }),
      this.prisma.permission.findMany({
        orderBy: { key: 'asc' },
      }),
    ]);

    return {
      roles: roles.map((role) => ({
        id: role.id,
        name: role.name,
        description: role.description,
        permissions: role.rolePermissions.map(
          (rolePermission) => rolePermission.permission.key,
        ),
      })),
      permissions: permissions.map((permission) => ({
        id: permission.id,
        key: permission.key,
        description: permission.description,
      })),
    };
  }

  async assignRoles(
    userId: string,
    roleIds: string[],
    actor: AuthenticatedUser,
  ) {
    this.assertAdministrator(actor);
    if (actor.id === userId) {
      throw new ForbiddenException(
        'You cannot assign or change your own roles',
      );
    }

    const uniqueRoleIds = Array.from(new Set(roleIds));
    const [user, roles] = await this.prisma.$transaction([
      this.prisma.user.findUnique({
        where: { id: userId },
        include: {
          userRoles: {
            include: { role: true },
          },
        },
      }),
      this.prisma.role.findMany({
        where: { id: { in: uniqueRoleIds } },
        orderBy: { name: 'asc' },
      }),
    ]);

    if (!user) {
      throw new NotFoundException('User not found');
    }
    if (roles.length !== uniqueRoleIds.length) {
      throw new BadRequestException('One or more selected roles do not exist');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.userRole.deleteMany({ where: { userId } });
      if (uniqueRoleIds.length) {
        await tx.userRole.createMany({
          data: uniqueRoleIds.map((roleId) => ({ userId, roleId })),
          skipDuplicates: true,
        });
      }

      const updated = await tx.user.findUnique({
        where: { id: userId },
        include: {
          userRoles: {
            include: { role: true },
          },
        },
      });

      await tx.auditLog.create({
        data: buildAuditRecord({
          entityType: 'USER_ROLE',
          entityId: userId,
          action: 'ASSIGN_ROLES',
          actorId: actor.id,
          actorDisplayName: actor.displayName,
          before: {
            roles: user.userRoles.map((userRole) => userRole.role.name),
          },
          after: {
            roles: updated?.userRoles.map((userRole) => userRole.role.name) ?? [],
          },
        }),
      });
    });

    return this.getUser(userId);
  }

  async updateRolePermissions(
    roleId: string,
    permissionIds: string[],
    actor: AuthenticatedUser,
  ) {
    this.assertAdministrator(actor);
    const uniquePermissionIds = Array.from(new Set(permissionIds));
    const role = await this.prisma.role.findUnique({
      where: { id: roleId },
      include: {
        rolePermissions: {
          include: { permission: true },
        },
      },
    });
    if (!role) {
      throw new NotFoundException('Role not found');
    }
    if (role.name === 'ADMIN') {
      throw new ForbiddenException(
        'The ADMIN role permission set cannot be modified',
      );
    }

    const permissions = await this.prisma.permission.findMany({
      where: { id: { in: uniquePermissionIds } },
    });
    if (permissions.length !== uniquePermissionIds.length) {
      throw new BadRequestException(
        'One or more selected permissions do not exist',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.rolePermission.deleteMany({ where: { roleId } });
      if (uniquePermissionIds.length) {
        await tx.rolePermission.createMany({
          data: uniquePermissionIds.map((permissionId) => ({
            roleId,
            permissionId,
          })),
          skipDuplicates: true,
        });
      }

      await tx.auditLog.create({
        data: buildAuditRecord({
          entityType: 'ROLE_PERMISSION',
          entityId: roleId,
          action: 'UPDATE_PERMISSIONS',
          actorId: actor.id,
          actorDisplayName: actor.displayName,
          before: {
            permissions: role.rolePermissions.map(
              (rolePermission) => rolePermission.permission.key,
            ),
          },
          after: {
            permissions: permissions.map((permission) => permission.key),
          },
        }),
      });
    });

    return this.listRolesAndPermissions();
  }

  async setUserStatus(
    userId: string,
    status: 'ACTIVE' | 'INACTIVE',
    actor: AuthenticatedUser,
  ) {
    this.assertAdministrator(actor);
    if (actor.id === userId) {
      throw new ForbiddenException(
        'You cannot activate or deactivate your own account',
      );
    }

    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
    });
    if (!existing) {
      throw new NotFoundException('User not found');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: userId },
        data: { status },
      });

      if (status === 'INACTIVE') {
        await tx.refreshSession.updateMany({
          where: { userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      await tx.auditLog.create({
        data: buildAuditRecord({
          entityType: 'USER',
          entityId: userId,
          action: status === 'ACTIVE' ? 'ACTIVATE' : 'DEACTIVATE',
          actorId: actor.id,
          actorDisplayName: actor.displayName,
          before: { status: existing.status },
          after: { status: user.status },
        }),
      });

      return user;
    });

    return this.getUser(updated.id);
  }

  private async getUser(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        displayName: true,
        status: true,
        employeeId: true,
        lastLoginAt: true,
        createdAt: true,
        updatedAt: true,
        userRoles: {
          select: {
            assignedAt: true,
            role: {
              select: { id: true, name: true, description: true },
            },
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return {
      ...user,
      roles: user.userRoles.map((userRole) => ({
        id: userRole.role.id,
        name: userRole.role.name,
        description: userRole.role.description,
        assignedAt: userRole.assignedAt,
      })),
    };
  }

  private assertAdministrator(actor: AuthenticatedUser) {
    if (!actor.roles.includes('ADMIN')) {
      throw new ForbiddenException(
        'Only administrators may manage user roles and account status',
      );
    }
  }
}
