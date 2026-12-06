import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEmployeeDto } from './create-employee.dto';
import { UpdateEmployeeDto } from './update-employee.dto';
import { AddSkillDto } from './add-skill.dto';
import { UpdateSkillProficiencyDto } from './update-skill-proficiency.dto';
import { AddCertificationDto } from './add-certification.dto';
import { UpdateCertificationDto } from './update-certification.dto';
import { SelfServiceEmployeeDto } from './self-service-employee.dto';
import {
  computeProfileCompleteness,
  ProfileCompletenessResult,
} from './profile-completeness';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { classToPlain } from 'class-transformer';
import { buildAuditRecord } from '../audit/audit-record';

interface AuditActor {
  id: string;
  displayName?: string;
}

interface EmployeeActor extends AuditActor {
  employeeId: string | null;
}

/** Fields an employee must never change through self-service. */
const PROTECTED_PROFILE_FIELDS = [
  'id',
  'employeeId',
  'userId',
  'employeeNumber',
  'firstName',
  'lastName',
  'email',
  'title',
  'hireDate',
  'status',
  'currentAllocationId',
] as const;

type EmployeeWithRelations = {
  id: string;
  [key: string]: unknown;
  skills?: unknown[];
  certifications?: unknown[];
};

@Injectable()
export class EmployeesService {
  constructor(@Inject(PrismaService) private prisma: PrismaService) {}

  private audit(
    actor: AuditActor | undefined,
    event: {
      entityType: string;
      entityId: string;
      action: string;
      before?: unknown;
      after?: unknown;
      justification?: string | null;
      metadata?: Record<string, unknown>;
    },
  ) {
    return buildAuditRecord({
      ...event,
      actorId: actor?.id ?? null,
      actorDisplayName: actor?.displayName ?? null,
    });
  }

  async createEmployee(data: CreateEmployeeDto, actor?: AuditActor) {
    // Validate DTO
    data = plainToInstance(CreateEmployeeDto, data);
    if (data.email) {
      data.email = data.email.trim().toLowerCase();
    }
    if (data.phone !== undefined) {
      data.phone = data.phone.trim() || undefined;
    }
    const dtoErrors = await validate(data);
    if (dtoErrors.length > 0) {
      const errors = dtoErrors.map(e => Object.values(e.constraints || {}));
      throw new BadRequestException(`Validation failed: ${JSON.stringify(errors)}`);
    }

    return this.prisma.$transaction(async (tx) => {
      const existingEmail = await tx.employee.findUnique({
        where: { email: data.email },
      });

      const existingNumber = await tx.employee.findUnique({
        where: { employeeNumber: data.employeeNumber },
      });
      const existingPhone = data.phone
        ? await tx.employee.findUnique({ where: { phone: data.phone } })
        : null;

      if (existingEmail) {
        throw new ConflictException('Email already exists');
      }

      if (existingNumber) {
        throw new ConflictException('Employee number already exists');
      }
      if (existingPhone) {
        throw new ConflictException('Phone number already exists');
      }

      const employee = await tx.employee.create({
        data: {
          employeeNumber: data.employeeNumber,
          firstName: data.firstName,
          lastName: data.lastName,
          email: data.email,
          phone: data.phone?.trim() || null,
          title: data.title,
          workMode: data.workMode,
          shift: data.shift,
          location: data.location,
          availabilityPercentage: data.availabilityPercentage,
          hireDate: data.hireDate,
          status: 'ACTIVE',
          currentAllocationId: data.currentAllocationId,
          careerInterests: data.careerInterests,
        },
      });

      // Provision self-service automatically when an account for this exact
      // email already exists. Never reassign an account linked to another
      // employee. New employee records without a corresponding login remain
      // manageable by HR until account provisioning is completed.
      if (typeof (tx as any).user?.findUnique === 'function') {
        const matchingUser = await tx.user.findUnique({
          where: { email: data.email.trim().toLowerCase() },
        });
        if (matchingUser?.employeeId && matchingUser.employeeId !== employee.id) {
          throw new ConflictException(
            'An account with this email is already linked to another employee profile',
          );
        }
        if (matchingUser && !matchingUser.employeeId) {
          const linkedUser = await tx.user.update({
            where: { id: matchingUser.id },
            data: { employeeId: employee.id },
          });
          await tx.auditLog.create({
            data: this.audit(actor, {
              entityType: 'USER',
              entityId: matchingUser.id,
              action: 'LINK_EMPLOYEE_PROFILE',
              before: matchingUser,
              after: linkedUser,
              metadata: { employeeId: employee.id },
            }),
          });
        }
      }

      await tx.auditLog.create({
        data: this.audit(actor, {
          entityType: 'EMPLOYEE',
          entityId: employee.id,
          action: 'CREATE',
          after: employee,
        }),
      });

      return classToPlain(employee) as any;
    });
  }

  async getEmployeeById(
    id: string,
    viewer?: { employeeId: string | null; canReadAll: boolean },
  ) {
    this.assertEmployeeAccess(id, viewer);
    const employee = await this.prisma.employee.findUnique({
      where: { id },
      include: {
        skills: {
          include: {
            skill: true,
          },
        },
        certifications: true,
        domainExperiences: { orderBy: { domain: 'asc' } },
        preference: true,
        allocations: {
          include: {
            resourceRequest: { include: { project: true } },
          },
          orderBy: { startDate: 'desc' },
        },
      },
    });

    if (!employee) {
      throw new NotFoundException('Employee not found');
    }

    return {
      ...(classToPlain(employee) as any),
      profileCompleteness: computeProfileCompleteness(employee),
    };
  }

  async getOwnProfile(actor: EmployeeActor) {
    const employeeId = this.requireOwnEmployeeId(actor);
    const employee = await this.prisma.employee.findUnique({
      where: { id: employeeId },
      include: {
        skills: { include: { skill: true } },
        certifications: true,
        domainExperiences: { orderBy: { domain: 'asc' } },
        preference: true,
        allocations: {
          include: {
            resourceRequest: { include: { project: true } },
          },
          orderBy: { startDate: 'desc' },
        },
      },
    });

    if (!employee) {
      throw new NotFoundException('Employee profile not found for this account');
    }

    return {
      ...(classToPlain(employee) as any),
      profileCompleteness: computeProfileCompleteness(employee),
    };
  }

  async getProfileCompleteness(
    id: string,
    viewer?: { employeeId: string | null; canReadAll: boolean },
  ): Promise<ProfileCompletenessResult> {
    this.assertEmployeeAccess(id, viewer);
    const employee = await this.prisma.employee.findUnique({
      where: { id },
      select: {
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        title: true,
        location: true,
        workMode: true,
        shift: true,
        skills: { select: { id: true } },
        certifications: { select: { id: true } },
      },
    });

    if (!employee) {
      throw new NotFoundException('Employee not found');
    }

    return computeProfileCompleteness(employee);
  }

  async getOwnProfileCompleteness(actor: EmployeeActor) {
    const employeeId = this.requireOwnEmployeeId(actor);
    return this.getProfileCompleteness(employeeId, {
      employeeId,
      canReadAll: false,
    });
  }

  /**
   * Self-service profile update. Identity from the authenticated user only;
   * protected employment/administrative fields are rejected explicitly (the
   * DTO whitelist rejects them first at the HTTP layer).
   */
  async updateOwnProfile(actor: EmployeeActor, data: SelfServiceEmployeeDto) {
    const employeeId = this.requireOwnEmployeeId(actor);
    const rejected = PROTECTED_PROFILE_FIELDS.filter(
      (field) =>
        (data as unknown as Record<string, unknown>)[field] !== undefined,
    );
    if (rejected.length) {
      throw new BadRequestException(
        `Protected fields cannot be changed through self-service: ${rejected.join(', ')}`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.employee.findUnique({
        where: { id: employeeId },
        include: { skills: true, certifications: true },
      });

      if (!existing) {
        throw new NotFoundException('Employee profile not found for this account');
      }

      const updated = await tx.employee.update({
        where: { id: employeeId },
        data: {
          ...(data.phone !== undefined && {
            phone: data.phone.trim() || null,
          }),
          ...(data.workMode !== undefined && { workMode: data.workMode }),
          ...(data.shift !== undefined && { shift: data.shift }),
          ...(data.location !== undefined && { location: data.location }),
          ...(data.availabilityPercentage !== undefined && {
            availabilityPercentage: data.availabilityPercentage,
          }),
          ...(data.careerInterests !== undefined && {
            careerInterests: data.careerInterests,
          }),
        },
        include: {
          skills: { include: { skill: true } },
          certifications: true,
          domainExperiences: { orderBy: { domain: 'asc' } },
          preference: true,
        },
      });

      await tx.auditLog.create({
        data: this.audit(actor, {
          entityType: 'EMPLOYEE',
          entityId: employeeId,
          action: 'SELF_SERVICE_UPDATE',
          before: existing,
          after: updated,
        }),
      });

      return {
        ...(classToPlain(updated) as any),
        profileCompleteness: computeProfileCompleteness(updated),
      };
    });
  }

  async activateEmployee(id: string, actor?: AuditActor) {
    return this.prisma.$transaction(async (tx) => {
      const employee = await tx.employee.findUnique({ where: { id } });

      if (!employee) {
        throw new NotFoundException('Employee not found');
      }

      if (employee.status === 'ACTIVE') {
        // Idempotent re-activation: no mutation, no duplicate audit record.
        return classToPlain(employee) as any;
      }

      const updated = await tx.employee.update({
        where: { id },
        data: { status: 'ACTIVE' },
      });

      await tx.auditLog.create({
        data: this.audit(actor, {
          entityType: 'EMPLOYEE',
          entityId: id,
          action: 'ACTIVATE',
          before: employee,
          after: updated,
        }),
      });

      return classToPlain(updated) as any;
    });
  }

  async listEmployees(
    page: number = 1,
    limit: number = 10,
    search?: string,
    status?: 'ACTIVE' | 'INACTIVE',
    viewer?: { employeeId: string | null; canReadAll: boolean },
  ) {
    const where: any = {};

    if (viewer && !viewer.canReadAll) {
      where.id = viewer.employeeId || '__no_employee_profile__';
    }

    if (search) {
      where.OR = [
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { employeeNumber: { contains: search, mode: 'insensitive' } },
      ];
    }

    // Default to ACTIVE if no status specified
    if (!status) {
      where.status = 'ACTIVE';
    } else {
      where.status = status;
    }

    const [employees, total] = await this.prisma.$transaction([
      this.prisma.employee.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { hireDate: 'desc' },
      }),
      this.prisma.employee.count({ where }),
    ]);

    return {
      data: classToPlain(employees) as any[],
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    };
  }

  async softDeleteEmployee(
    id: string,
    checkAllocations: boolean = true,
    actor?: AuditActor,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const employee = await tx.employee.findUnique({
        where: { id },
      });

      if (!employee) {
        throw new NotFoundException('Employee not found');
      }

      if (employee.status === 'INACTIVE') {
        return classToPlain(employee) as any;
      }

      if (checkAllocations && employee.currentAllocationId) {
        throw new ConflictException(
          'Cannot deactivate employee with a current allocation. Release or cancel the current allocation first.',
        );
      }

      if (checkAllocations) {
        const hasActiveAllocation = await tx.allocation.count({
          where: {
            employeeId: id,
            status: {
              in: ['CONFIRMED', 'PENDING'],
            },
          },
        });

        if (hasActiveAllocation > 0) {
          throw new ConflictException(
            'Cannot deactivate employee with CONFIRMED or PENDING allocations. Release or cancel allocations first.',
          );
        }
      }

      // Soft delete by updating status to INACTIVE
      const updated = await tx.employee.update({
        where: { id },
        data: { status: 'INACTIVE' },
      });

      await tx.auditLog.create({
        data: this.audit(actor, {
          entityType: 'EMPLOYEE',
          entityId: id,
          action: 'DEACTIVATE',
          before: employee,
          after: updated,
        }),
      });

      return classToPlain(updated) as any;
    });
  }

  async updateEmployee(
    id: string,
    data: UpdateEmployeeDto,
    actor?: AuditActor,
  ) {
    data = plainToInstance(UpdateEmployeeDto, data);
    if (data.email !== undefined) {
      data.email = data.email.trim().toLowerCase();
    }
    if (data.phone !== undefined) {
      data.phone = data.phone.trim() || undefined;
    }
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.employee.findUnique({
        where: { id },
      });

      if (!existing) {
        throw new NotFoundException('Employee not found');
      }

      if (data.email && data.email !== existing.email) {
        const emailExists = await tx.employee.findUnique({
          where: { email: data.email },
        });
        if (emailExists) {
          throw new ConflictException('Email already exists');
        }
      }

      if (data.employeeNumber && data.employeeNumber !== existing.employeeNumber) {
        const numberExists = await tx.employee.findUnique({
          where: { employeeNumber: data.employeeNumber },
        });
        if (numberExists) {
          throw new ConflictException('Employee number already exists');
        }
      }

      if (data.phone && data.phone !== existing.phone) {
        const phoneExists = await tx.employee.findUnique({
          where: { phone: data.phone },
        });
        if (phoneExists) {
          throw new ConflictException('Phone number already exists');
        }
      }

      const updated = await tx.employee.update({
        where: { id },
        data: {
          firstName: data.firstName,
          lastName: data.lastName,
          email: data.email,
          phone:
            data.phone === undefined ? undefined : data.phone.trim() || null,
          title: data.title,
          workMode: data.workMode,
          shift: data.shift,
          location: data.location,
          availabilityPercentage: data.availabilityPercentage,
          hireDate: data.hireDate,
          currentAllocationId: data.currentAllocationId,
          careerInterests: data.careerInterests,
        },
      });

      await tx.auditLog.create({
        data: this.audit(actor, {
          entityType: 'EMPLOYEE',
          entityId: id,
          action: 'UPDATE',
          before: existing,
          after: updated,
        }),
      });

      return classToPlain(updated) as any;
    });
  }

  async addEmployeeSkill(
    employeeId: string,
    skillData: AddSkillDto,
    actor?: AuditActor,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const employee = await tx.employee.findUnique({
        where: { id: employeeId },
      });

      if (!employee) {
        throw new NotFoundException('Employee not found');
      }

      const skill = await tx.skill.findUnique({
        where: { id: skillData.skillId },
      });

      if (!skill) {
        throw new NotFoundException('Skill not found');
      }

      const existingSkill = await tx.employeeSkill.findUnique({
        where: {
          employeeId_skillId: {
            employeeId,
            skillId: skillData.skillId,
          },
        },
      });

      if (existingSkill) {
        throw new ConflictException(
          'Employee already has this skill. Use update skill proficiency instead.',
        );
      }

      const employeeSkill = await tx.employeeSkill.create({
        data: {
          employeeId,
          skillId: skillData.skillId,
          proficiencyLevel: skillData.proficiencyLevel,
          yearsOfExperience: skillData.yearsOfExperience,
          primarySkill: skillData.primarySkill,
        },
      });

      await tx.auditLog.create({
        data: this.audit(actor, {
          entityType: 'EMPLOYEE_SKILL',
          entityId: employeeSkill.id,
          action: 'CREATE',
          after: employeeSkill,
          metadata: { employeeId, skillName: skill.name },
        }),
      });

      return classToPlain(employeeSkill) as any;
    });
  }

  async removeEmployeeSkill(
    employeeId: string,
    skillId: string,
    actor?: AuditActor,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const employeeSkill = await tx.employeeSkill.findUnique({
        where: {
          employeeId_skillId: {
            employeeId,
            skillId,
          },
        },
      });

      if (!employeeSkill) {
        throw new NotFoundException('Employee does not have this skill');
      }

      await tx.employeeSkill.delete({
        where: {
          employeeId_skillId: {
            employeeId,
            skillId,
          },
        },
      });

      await tx.auditLog.create({
        data: this.audit(actor, {
          entityType: 'EMPLOYEE_SKILL',
          entityId: employeeSkill.id,
          action: 'DELETE',
          before: employeeSkill,
          metadata: { employeeId },
        }),
      });
    });
  }

  async addCertification(
    employeeId: string,
    certData: AddCertificationDto,
    actor?: AuditActor,
  ) {
    if (certData.expiryDate && certData.issueDate > certData.expiryDate) {
      throw new BadRequestException('Expiry date cannot be before issue date');
    }

    return this.prisma.$transaction(async (tx) => {
      const employee = await tx.employee.findUnique({
        where: { id: employeeId },
      });

      if (!employee) {
        throw new NotFoundException('Employee not found');
      }

      const existingCert = await tx.certification.findFirst({
        where: {
          employeeId,
          name: certData.name,
        },
      });

      if (existingCert) {
        throw new ConflictException(
          'Certification with this name already exists for this employee',
        );
      }

      const certification = await tx.certification.create({
        data: {
          employeeId,
          name: certData.name,
          issuingOrganization: certData.issuingOrganization,
          issueDate: certData.issueDate,
          expiryDate: certData.expiryDate,
          level: certData.level,
          status: certData.status,
          notes: certData.notes,
        },
      });

      await tx.auditLog.create({
        data: this.audit(actor, {
          entityType: 'CERTIFICATION',
          entityId: certification.id,
          action: 'CREATE',
          after: certification,
          metadata: { employeeId },
        }),
      });

      return classToPlain(certification) as any;
    });
  }

  async updateCertification(
    employeeId: string,
    certId: string,
    certData: UpdateCertificationDto,
    actor?: AuditActor,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const certification = await tx.certification.findFirst({
        where: {
          id: certId,
          employeeId,
        },
      });

      if (!certification) {
        throw new NotFoundException(
          'Certification not found or does not belong to this employee',
        );
      }

      const effectiveIssueDate = certData.issueDate ?? certification.issueDate;
      const effectiveExpiryDate = certData.expiryDate ?? certification.expiryDate;
      if (effectiveIssueDate > effectiveExpiryDate) {
        throw new BadRequestException('Expiry date cannot be before issue date');
      }

      if (certData.name && certData.name !== certification.name) {
        const duplicate = await tx.certification.findFirst({
          where: {
            employeeId,
            name: certData.name,
            NOT: { id: certId },
          },
        });
        if (duplicate) {
          throw new ConflictException(
            'Certification with this name already exists for this employee',
          );
        }
      }

      const updated = await tx.certification.update({
        where: {
          id: certId,
        },
        data: {
          name: certData.name,
          issuingOrganization: certData.issuingOrganization,
          issueDate: certData.issueDate,
          expiryDate: certData.expiryDate,
          level: certData.level,
          status: certData.status,
          notes: certData.notes,
        },
      });

      await tx.auditLog.create({
        data: this.audit(actor, {
          entityType: 'CERTIFICATION',
          entityId: certId,
          action: 'UPDATE',
          before: certification,
          after: updated,
          metadata: { employeeId },
        }),
      });

      return classToPlain(updated) as any;
    });
  }

  async listEmployeeCertifications(
    employeeId: string,
    viewer?: { employeeId: string | null; canReadAll: boolean },
  ) {
    this.assertEmployeeAccess(employeeId, viewer);
    const employee = await this.prisma.employee.findUnique({
      where: { id: employeeId },
    });

    if (!employee) {
      throw new NotFoundException('Employee not found');
    }

    const certifications = await this.prisma.certification.findMany({
      where: { employeeId },
    });

    return classToPlain(certifications) as any[];
  }

  async removeCertification(
    employeeId: string,
    certId: string,
    actor?: AuditActor,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const certification = await tx.certification.findFirst({
        where: { id: certId, employeeId },
      });

      if (!certification) {
        throw new NotFoundException(
          'Certification not found or does not belong to this employee',
        );
      }

      await tx.certification.delete({ where: { id: certId } });

      await tx.auditLog.create({
        data: this.audit(actor, {
          entityType: 'CERTIFICATION',
          entityId: certId,
          action: 'DELETE',
          before: certification,
          metadata: { employeeId },
        }),
      });
    });
  }

  // -------------------------------------------------------------------------
  // Self-service wrappers: the target employee is always derived from the
  // authenticated principal, never from the request body or path.
  // -------------------------------------------------------------------------

  addOwnSkill(actor: EmployeeActor, skillData: AddSkillDto, auditActor?: AuditActor) {
    return this.addEmployeeSkill(
      this.requireOwnEmployeeId(actor),
      skillData,
      auditActor ?? actor,
    );
  }

  updateOwnSkillProficiency(
    actor: EmployeeActor,
    skillId: string,
    data: UpdateSkillProficiencyDto,
    auditActor?: AuditActor,
  ) {
    return this.updateEmployeeSkillProficiency(
      this.requireOwnEmployeeId(actor),
      skillId,
      data,
      auditActor ?? actor,
    );
  }

  removeOwnSkill(actor: EmployeeActor, skillId: string, auditActor?: AuditActor) {
    return this.removeEmployeeSkill(
      this.requireOwnEmployeeId(actor),
      skillId,
      auditActor ?? actor,
    );
  }

  addOwnCertification(
    actor: EmployeeActor,
    certData: AddCertificationDto,
    auditActor?: AuditActor,
  ) {
    return this.addCertification(
      this.requireOwnEmployeeId(actor),
      certData,
      auditActor ?? actor,
    );
  }

  updateOwnCertification(
    actor: EmployeeActor,
    certId: string,
    certData: UpdateCertificationDto,
    auditActor?: AuditActor,
  ) {
    return this.updateCertification(
      this.requireOwnEmployeeId(actor),
      certId,
      certData,
      auditActor ?? actor,
    );
  }

  removeOwnCertification(actor: EmployeeActor, certId: string, auditActor?: AuditActor) {
    return this.removeCertification(
      this.requireOwnEmployeeId(actor),
      certId,
      auditActor ?? actor,
    );
  }

  async updateEmployeeSkillProficiency(
    employeeId: string,
    skillId: string,
    data: UpdateSkillProficiencyDto,
    actor?: AuditActor,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const employeeSkill = await tx.employeeSkill.findUnique({
        where: {
          employeeId_skillId: {
            employeeId,
            skillId,
          },
        },
      });

      if (!employeeSkill) {
        throw new NotFoundException('Employee does not have this skill');
      }

      const updated = await tx.employeeSkill.update({
        where: {
          employeeId_skillId: {
            employeeId,
            skillId,
          },
        },
        data: {
          ...(data.proficiencyLevel !== undefined && {
            proficiencyLevel: data.proficiencyLevel,
          }),
          ...(data.yearsOfExperience !== undefined && {
            yearsOfExperience: data.yearsOfExperience,
          }),
        },
      });

      await tx.auditLog.create({
        data: this.audit(actor, {
          entityType: 'EMPLOYEE_SKILL',
          entityId: employeeSkill.id,
          action: 'UPDATE',
          before: employeeSkill,
          after: updated,
          metadata: { employeeId },
        }),
      });

      return classToPlain(updated) as any;
    });
  }

  private assertEmployeeAccess(
    employeeId: string,
    viewer?: { employeeId: string | null; canReadAll: boolean },
  ) {
    if (!viewer || viewer.canReadAll) {
      return;
    }

    if (!viewer.employeeId || viewer.employeeId !== employeeId) {
      throw new ForbiddenException(
        'You do not have permission to view this employee profile',
      );
    }
  }

  private requireOwnEmployeeId(actor: EmployeeActor): string {
    if (!actor.employeeId) {
      throw new NotFoundException(
        'No employee profile is linked to your account. Contact HR to link or create your employee profile.',
      );
    }
    return actor.employeeId;
  }
}
