import { Injectable, NotFoundException } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEmployeeDto } from './create-employee.dto';
import { UpdateEmployeeDto } from './update-employee.dto';
import { AddSkillDto } from './add-skill.dto';
import { UpdateSkillProficiencyDto } from './update-skill-proficiency.dto';
import { AddCertificationDto } from './add-certification.dto';
import { UpdateCertificationDto } from './update-certification.dto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { classToPlain } from 'class-transformer';

@Injectable()
export class EmployeesService {
  constructor(@Inject(PrismaService) private prisma: PrismaService) {}

  async createEmployee(data: CreateEmployeeDto) {
    // Validate DTO
    data = plainToInstance(CreateEmployeeDto, data);
    const dtoErrors = await validate(data);
    if (dtoErrors.length > 0) {
      const errors = dtoErrors.map(e => Object.values(e.constraints || {}));
      throw new Error(`Validation failed: ${JSON.stringify(errors)}`);
    }

    // Check for existing employee with same email or employeeNumber
    const existingEmail = await this.prisma.employee.findUnique({
      where: { email: data.email },
    });

    const existingNumber = await this.prisma.employee.findUnique({
      where: { employeeNumber: data.employeeNumber },
    });

    if (existingEmail) {
      throw new Error('Email already exists');
    }

    if (existingNumber) {
      throw new Error('Employee number already exists');
    }

    // Create the employee
    const employee = await this.prisma.employee.create({
      data: {
        employeeNumber: data.employeeNumber,
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        phone: data.phone,
        title: data.title,
        workMode: data.workMode,
        shift: data.shift,
        location: data.location,
        availabilityPercentage: data.availabilityPercentage,
        hireDate: data.hireDate,
        status: 'ACTIVE',
        currentAllocationId: data.currentAllocationId,
      },
    });

    return classToPlain(employee) as any;
  }

  async getEmployeeById(id: string) {
    const employee = await this.prisma.employee.findUnique({
      where: { id },
      include: {
        skills: {
          include: {
            skill: true,
          },
        },
        certifications: true,
      },
    });

    if (!employee) {
      throw new NotFoundException('Employee not found');
    }

    return classToPlain(employee) as any;
  }

  async listEmployees(
    page: number = 1,
    limit: number = 10,
    search?: string,
    status?: 'ACTIVE' | 'INACTIVE',
  ) {
    const where: any = {};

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

  async softDeleteEmployee(id: string, checkAllocations: boolean = true) {
    // Check if employee exists
    const employee = await this.prisma.employee.findUnique({
      where: { id },
    });

    if (!employee) {
      throw new NotFoundException('Employee not found');
    }

    // Check if employee has a current allocation set
    if (checkAllocations && employee.currentAllocationId) {
      throw new Error(
        'Cannot deactivate employee with a current allocation. Release or cancel the current allocation first.',
      );
    }

    // Check for CONFIRMED or PENDING allocations if requested
    if (checkAllocations) {
      const hasActiveAllocation = await this.prisma.allocation.count({
        where: {
          employeeId: id,
          status: {
            in: ['CONFIRMED', 'PENDING'],
          },
        },
      });

      if (hasActiveAllocation > 0) {
        throw new Error(
          'Cannot deactivate employee with CONFIRMED or PENDING allocations. Release or cancel allocations first.',
        );
      }
    }

    // Soft delete by updating status to INACTIVE
    const updated = await this.prisma.employee.update({
      where: { id },
      data: { status: 'INACTIVE' },
    });

    return classToPlain(updated) as any;
  }

  async updateEmployee(id: string, data: UpdateEmployeeDto) {
    // Check if employee exists
    const existing = await this.prisma.employee.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException('Employee not found');
    }

    // Check for duplicate email if email is being updated
    if (data.email && data.email !== existing.email) {
      const emailExists = await this.prisma.employee.findUnique({
        where: { email: data.email },
      });
      if (emailExists) {
        throw new Error('Email already exists');
      }
    }

    // Check for duplicate employee number if it's being updated
    if (data.employeeNumber && data.employeeNumber !== existing.employeeNumber) {
      const numberExists = await this.prisma.employee.findUnique({
        where: { employeeNumber: data.employeeNumber },
      });
      if (numberExists) {
        throw new Error('Employee number already exists');
      }
    }

    const employee = await this.prisma.employee.update({
      where: { id },
      data: {
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        phone: data.phone,
        title: data.title,
        workMode: data.workMode,
        shift: data.shift,
        location: data.location,
        availabilityPercentage: data.availabilityPercentage,
        hireDate: data.hireDate,
        currentAllocationId: data.currentAllocationId,
      },
    });

    return classToPlain(employee) as any;
  }
async addEmployeeSkill(employeeId: string, skillData: AddSkillDto) {
    // Check if employee exists
    const employee = await this.prisma.employee.findUnique({
      where: { id: employeeId },
    });

    if (!employee) {
      throw new NotFoundException('Employee not found');
    }

    // Check if skill exists
    const skill = await this.prisma.skill.findUnique({
      where: { id: skillData.skillId },
    });
    
    if (!skill) {
      throw new NotFoundException('Skill not found');
    }

    // Check if employee already has this skill (unique constraint: [employeeId, skillId])
    const existingSkill = await this.prisma.employeeSkill.findUnique({
      where: {
        employeeId_skillId: {
          employeeId,
          skillId: skillData.skillId,
        },
      },
    });

    if (existingSkill) {
      throw new Error('Employee already has this skill. Use update skill proficiency instead.');
    }

    // Create the employee skill
    const employeeSkill = await this.prisma.employeeSkill.create({
      data: {
        employeeId,
        skillId: skillData.skillId,
        proficiencyLevel: skillData.proficiencyLevel,
        yearsOfExperience: skillData.yearsOfExperience,
        primarySkill: skillData.primarySkill,
      },
    });

    return classToPlain(employeeSkill) as any;
  }

  async removeEmployeeSkill(employeeId: string, skillId: string) {
    // Check if employee exists
    const employee = await this.prisma.employee.findUnique({
      where: { id: employeeId },
    });

    if (!employee) {
      throw new NotFoundException('Employee not found');
    }

    // Check if skill exists
    const skill = await this.prisma.skill.findUnique({
      where: { id: skillId },
    });

    if (!skill) {
      throw new NotFoundException('Skill not found');
    }

    // Check if employee has this skill
    const existingSkill = await this.prisma.employeeSkill.findUnique({
      where: {
        employeeId_skillId: {
          employeeId,
          skillId,
        },
      },
    });

    if (!existingSkill) {
      throw new NotFoundException('Employee does not have this skill');
    }

    // Remove the employee skill
    await this.prisma.employeeSkill.delete({
      where: {
        employeeId_skillId: {
          employeeId,
          skillId,
        },
      },
    });
  }

  async addCertification(employeeId: string, certData: AddCertificationDto) {
    // Check if employee exists
    const employee = await this.prisma.employee.findUnique({
      where: { id: employeeId },
    });

    if (!employee) {
      throw new NotFoundException('Employee not found');
    }

    // Validate dates: issueDate should be before expiryDate if expiryDate is provided
    if (certData.expiryDate && certData.issueDate > certData.expiryDate) {
      throw new Error('Expiry date cannot be before issue date');
    }

    // Check if certification with same name already exists for this employee
    const existingCert = await this.prisma.certification.findFirst({
      where: {
        employeeId,
        name: certData.name,
      },
    });

    if (existingCert) {
      throw new Error('Certification with this name already exists for this employee');
    }

    // Create the certification
    const certification = await this.prisma.certification.create({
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

    return classToPlain(certification) as any;
  }

  async updateCertification(
    employeeId: string,
    certId: string,
    certData: UpdateCertificationDto,
  ) {
    // Check if employee exists
    const employee = await this.prisma.employee.findUnique({
      where: { id: employeeId },
    });

    if (!employee) {
      throw new NotFoundException('Employee not found');
    }

    // Check if certification exists and belongs to this employee
    const certification = await this.prisma.certification.findFirst({
      where: {
        id: certId,
        employeeId,
      },
    });

    if (!certification) {
      throw new NotFoundException('Certification not found or does not belong to this employee');
    }

    // Validate dates if both issueDate and expiryDate are provided
    if (certData.issueDate && certData.expiryDate && certData.issueDate > certData.expiryDate) {
      throw new Error('Expiry date cannot be before issue date');
    }

    // Update the certification
    const updated = await this.prisma.certification.update({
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

    return classToPlain(updated) as any;
  }

  async listEmployeeCertifications(employeeId: string) {
    // Check if employee exists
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

  async updateEmployeeSkillProficiency(
    employeeId: string,
    skillId: string,
    data: UpdateSkillProficiencyDto,
  ) {
    // Check if employee has this skill
    const existingSkill = await this.prisma.employeeSkill.findUnique({
      where: {
        employeeId_skillId: {
          employeeId,
          skillId,
        },
      },
    });

    if (!existingSkill) {
      throw new NotFoundException('Employee does not have this skill');
    }

    const updated = await this.prisma.employeeSkill.update({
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

    return classToPlain(updated) as any;
  }
}
