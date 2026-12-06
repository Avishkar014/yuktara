import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { buildAuditRecord } from '../audit/audit-record';
import {
  CreateDomainExperienceDto,
  UpdateDomainExperienceDto,
} from './domain-experience.dto';
import { UpdateEmployeePreferenceDto } from './employee-preference.dto';

interface MatchingDataActor {
  id: string;
  displayName?: string;
}

@Injectable()
export class EmployeeMatchingDataService {
  constructor(private readonly prisma: PrismaService) {}

  async createDomainExperience(
    employeeId: string,
    data: CreateDomainExperienceDto,
    actor: MatchingDataActor,
  ) {
    if (!employeeId) throw new ForbiddenException('No employee profile is linked to this account');
    return this.prisma.$transaction(async (tx) => {
      const employee = await tx.employee.findUnique({
        where: { id: employeeId },
        select: { id: true },
      });
      if (!employee) throw new NotFoundException('Employee not found');

      const duplicate = await tx.employeeDomainExperience.findFirst({
        where: {
          employeeId,
          domain: { equals: data.domain, mode: 'insensitive' },
        },
      });
      if (duplicate) {
        throw new ConflictException(
          'Employee already has experience recorded for this domain',
        );
      }

      const experience = await tx.employeeDomainExperience.create({
        data: {
          employeeId,
          domain: data.domain,
          yearsOfExperience: data.yearsOfExperience,
          evidenceProjectReference: data.evidenceProjectReference?.trim() || null,
        },
      });
      await tx.auditLog.create({
        data: buildAuditRecord({
          entityType: 'EMPLOYEE_DOMAIN_EXPERIENCE',
          entityId: experience.id,
          action: 'CREATE',
          actorId: actor.id,
          actorDisplayName: actor.displayName ?? null,
          after: experience,
          metadata: { employeeId },
        }),
      });
      return experience;
    });
  }

  async updateDomainExperience(
    employeeId: string,
    experienceId: string,
    data: UpdateDomainExperienceDto,
    actor: MatchingDataActor,
  ) {
    if (!employeeId) throw new ForbiddenException('No employee profile is linked to this account');
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.employeeDomainExperience.findFirst({
        where: { id: experienceId, employeeId },
      });
      if (!existing) {
        throw new NotFoundException(
          'Domain experience not found or does not belong to this employee',
        );
      }
      if (data.domain && data.domain.toLowerCase() !== existing.domain.toLowerCase()) {
        const duplicate = await tx.employeeDomainExperience.findFirst({
          where: {
            employeeId,
            id: { not: experienceId },
            domain: { equals: data.domain, mode: 'insensitive' },
          },
        });
        if (duplicate) {
          throw new ConflictException(
            'Employee already has experience recorded for this domain',
          );
        }
      }
      const updated = await tx.employeeDomainExperience.update({
        where: { id: experienceId },
        data: {
          domain: data.domain,
          yearsOfExperience: data.yearsOfExperience,
          evidenceProjectReference:
            data.evidenceProjectReference === undefined
              ? undefined
              : data.evidenceProjectReference.trim() || null,
        },
      });
      await tx.auditLog.create({
        data: buildAuditRecord({
          entityType: 'EMPLOYEE_DOMAIN_EXPERIENCE',
          entityId: experienceId,
          action: 'UPDATE',
          actorId: actor.id,
          actorDisplayName: actor.displayName ?? null,
          before: existing,
          after: updated,
          metadata: { employeeId },
        }),
      });
      return updated;
    });
  }

  async deleteDomainExperience(
    employeeId: string,
    experienceId: string,
    actor: MatchingDataActor,
  ) {
    if (!employeeId) throw new ForbiddenException('No employee profile is linked to this account');
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.employeeDomainExperience.findFirst({
        where: { id: experienceId, employeeId },
      });
      if (!existing) {
        throw new NotFoundException(
          'Domain experience not found or does not belong to this employee',
        );
      }
      await tx.employeeDomainExperience.delete({ where: { id: experienceId } });
      await tx.auditLog.create({
        data: buildAuditRecord({
          entityType: 'EMPLOYEE_DOMAIN_EXPERIENCE',
          entityId: experienceId,
          action: 'DELETE',
          actorId: actor.id,
          actorDisplayName: actor.displayName ?? null,
          before: existing,
          metadata: { employeeId },
        }),
      });
    });
  }

  async updatePreference(
    employeeId: string,
    data: UpdateEmployeePreferenceDto,
    actor: MatchingDataActor,
  ) {
    if (!employeeId) throw new ForbiddenException('No employee profile is linked to this account');
    return this.prisma.$transaction(async (tx) => {
      const employee = await tx.employee.findUnique({
        where: { id: employeeId },
        select: { id: true },
      });
      if (!employee) throw new NotFoundException('Employee not found');

      const existing = await tx.employeePreference.findUnique({
        where: { employeeId },
      });
      const preference = existing
        ? await tx.employeePreference.update({
            where: { employeeId },
            data: {
              preferredLocations: data.preferredLocations,
              preferredWorkModes: data.preferredWorkModes,
              preferredDomains: data.preferredDomains,
              preferredRoles: data.preferredRoles,
            },
          })
        : await tx.employeePreference.create({
            data: {
              employeeId,
              preferredLocations: data.preferredLocations ?? [],
              preferredWorkModes: data.preferredWorkModes ?? [],
              preferredDomains: data.preferredDomains ?? [],
              preferredRoles: data.preferredRoles ?? [],
            },
          });
      await tx.auditLog.create({
        data: buildAuditRecord({
          entityType: 'EMPLOYEE_PREFERENCE',
          entityId: preference.id,
          action: existing ? 'UPDATE' : 'CREATE',
          actorId: actor.id,
          actorDisplayName: actor.displayName ?? null,
          before: existing,
          after: preference,
          metadata: { employeeId },
        }),
      });
      return preference;
    });
  }
}
