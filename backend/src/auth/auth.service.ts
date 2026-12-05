import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './login.dto';
import { AccessTokenPayload, AuthenticatedUser } from './auth.types';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'crypto';
import { buildAuditRecord } from '../audit/audit-record';
import { RequestContext } from '../common/request-context';

// A valid bcrypt hash for a non-account sentinel. Comparing against it keeps
// the password-verification path similar when the submitted account does not
// exist, reducing account-enumeration timing differences.
const DUMMY_PASSWORD_HASH =
  '$2b$12$Me0ZLuk4IhVoqrYdov9vFO.B30MQYf3Yxk15HZJJsWDgMnz0n.z2u';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async login(dto: LoginDto, context?: RequestContext) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: {
        userRoles: {
          include: {
            role: {
              include: {
                rolePermissions: {
                  include: { permission: true },
                },
              },
            },
          },
        },
      },
    });

    const passwordMatches = await bcrypt.compare(
      dto.password,
      user?.passwordHash ?? DUMMY_PASSWORD_HASH,
    );
    if (!user || user.status !== 'ACTIVE' || !passwordMatches) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const principal = this.toPrincipal(user);
    const accessToken = await this.createAccessToken(principal);
    const refreshToken = await this.createRefreshSession(user.id);

    // Business update and its audit record commit together; if the audit
    // write fails, the login mutation rolls back rather than going unaudited.
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      });
      await tx.auditLog.create({
        data: buildAuditRecord({
          entityType: 'AUTH_SESSION',
          entityId: user.id,
          action: 'LOGIN',
          actorId: user.id,
          actorDisplayName: user.displayName,
        }),
      });
    });

    return {
      accessToken,
      refreshToken,
      user: principal,
    };
  }

  async refresh(rawToken: string | undefined, _context?: RequestContext) {
    if (!rawToken) {
      throw new UnauthorizedException('Refresh session is required');
    }

    const tokenHash = this.hashRefreshToken(rawToken);
    const session = await this.prisma.refreshSession.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (
      !session ||
      session.revokedAt ||
      session.expiresAt <= new Date() ||
      session.user.status !== 'ACTIVE'
    ) {
      throw new UnauthorizedException('Refresh session is invalid or expired');
    }

    const revoked = await this.prisma.refreshSession.updateMany({
      where: {
        id: session.id,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      data: { revokedAt: new Date() },
    });

    if (revoked.count !== 1) {
      throw new UnauthorizedException('Refresh session has already been revoked');
    }

    const principal = await this.getPrincipal(session.userId);
    const accessToken = await this.createAccessToken(principal);
    const refreshToken = await this.createRefreshSession(session.userId);

    return { accessToken, refreshToken, user: principal };
  }

  async logout(rawToken: string | undefined, context?: RequestContext) {
    if (rawToken) {
      const tokenHash = this.hashRefreshToken(rawToken);
      await this.prisma.$transaction(async (tx) => {
        const session = await tx.refreshSession.findUnique({
          where: { tokenHash },
          select: { id: true, userId: true, revokedAt: true },
        });
        await tx.refreshSession.updateMany({
          where: { tokenHash, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        if (session && !session.revokedAt) {
          await tx.auditLog.create({
            data: buildAuditRecord({
              entityType: 'AUTH_SESSION',
              entityId: session.userId,
              action: 'LOGOUT',
              actorId: session.userId,
            }),
          });
        }
      });
    }
  }

  async getPrincipal(userId: string): Promise<AuthenticatedUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        userRoles: {
          include: {
            role: {
              include: {
                rolePermissions: {
                  include: { permission: true },
                },
              },
            },
          },
        },
      },
    });

    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('User is inactive or does not exist');
    }

    return this.toPrincipal(user);
  }

  private async createAccessToken(user: AuthenticatedUser) {
    const payload: AccessTokenPayload = {
      sub: user.id,
      email: user.email,
      type: 'access',
    };

    return this.jwtService.signAsync(payload, {
      secret: process.env.JWT_ACCESS_SECRET,
      expiresIn: Number(process.env.JWT_ACCESS_TTL_SECONDS || 900),
    });
  }

  private async createRefreshSession(userId: string) {
    const token = randomBytes(48).toString('base64url');
    const expiresAt = new Date(
      Date.now() + Number(process.env.JWT_REFRESH_TTL_DAYS || 7) * 86400000,
    );

    await this.prisma.refreshSession.create({
      data: {
        userId,
        tokenHash: this.hashRefreshToken(token),
        expiresAt,
      },
    });

    return token;
  }

  private hashRefreshToken(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  private toPrincipal(user: any): AuthenticatedUser {
    const roles = user.userRoles.map((userRole: any) => userRole.role.name);
    const permissions: string[] = Array.from(
      new Set(
        user.userRoles.flatMap((userRole: any) =>
          userRole.role.rolePermissions.map(
            (rolePermission: any) => rolePermission.permission.key,
          ),
        ),
      ),
    );

    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      employeeId: user.employeeId,
      roles,
      permissions,
    };
  }
}
