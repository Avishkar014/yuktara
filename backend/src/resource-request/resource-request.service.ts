import { Injectable, NotFoundException } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateResourceRequestDto } from './create-resource-request.dto';
import { UpdateResourceRequestDto } from './update-resource-request.dto';
import { AddMandatorySkillDto } from './add-mandatory-skill.dto';
import { AddPreferredSkillDto } from './add-preferred-skill.dto';
import { UpdateRequestSkillDto } from './update-request-skill.dto';
import { validate } from 'class-validator';
import { plainToInstance, classToPlain } from 'class-transformer';

@Injectable()
export class ResourceRequestService {
  constructor(@Inject(PrismaService) private prisma: PrismaService) {}

  async createResourceRequest(data: CreateResourceRequestDto) {
    data = plainToInstance(CreateResourceRequestDto, data);
    const dtoErrors = await validate(data);
    if (dtoErrors.length > 0) {
      const errors = dtoErrors.map(e => Object.values(e.constraints || {}));
      throw new Error('Validation failed: ' + JSON.stringify(errors));
    }

    const project = await this.prisma.project.findUnique({
      where: { id: data.projectId },
    });

    if (!project) {
      throw new Error('Project not found');
    }

    const resourceRequest = await this.prisma.resourceRequest.create({
      data: {
        projectId: data.projectId,
        requesterId: data.requesterId,
        title: data.title,
        description: data.description,
        headcount: data.headcount,
        experienceRange: data.experienceRange,
        allocationPercentage: data.allocationPercentage,
        dateRangeStart: data.dateRangeStart,
        dateRangeEnd: data.dateRangeEnd,
        workMode: data.workMode,
        location: data.location,
        shift: data.shift,
        priority: data.priority,
        billingStatus: data.billingStatus,
        businessJustification: data.businessJustification,
        expectedFulfillmentDate: data.expectedFulfillmentDate,
        status: data.status,
        resourceRequestSkills: {
          create: [
            ...(data.mandatorySkills ?? []).map((s) => ({
              skillId: s.skillId,
              mandatory: true,
              minimumProficiency: s.minimumProficiency,
            })),
            ...(data.preferredSkills ?? []).map((s) => ({
              skillId: s.skillId,
              mandatory: false,
              minimumProficiency: s.minimumProficiency,
            })),
          ],
        },
      },
    });

    return classToPlain(resourceRequest) as any;
  }

  async getResourceRequest(id: string) {
    const resourceRequest = await this.prisma.resourceRequest.findUnique({
      where: { id },
      include: {
        project: true,
        resourceRequestSkills: {
          include: {
            skill: true,
          },
        },
      },
    });

    if (!resourceRequest) {
      throw new NotFoundException('Resource request not found');
    }

    return classToPlain(resourceRequest) as any;
  }

  async listResourceRequests(
    page: number = 1,
    limit: number = 10,
    projectId?: string,
    status?: string,
  ) {
    const where: any = {};

    if (projectId) {
      where.projectId = projectId;
    }

    if (status) {
      where.status = status;
    }

    const [resourceRequests, total] = await this.prisma.$transaction([
      this.prisma.resourceRequest.findMany({
        where,
        include: {
          project: true,
          resourceRequestSkills: {
            include: { skill: true },
          },
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.resourceRequest.count({ where }),
    ]);

    return {
      data: classToPlain(resourceRequests) as any[],
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    };
  }

  async updateResourceRequest(
    id: string,
    data: UpdateResourceRequestDto,
  ) {
    const existing = await this.prisma.resourceRequest.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException('Resource request not found');
    }

    const updated = await this.prisma.resourceRequest.update({
      where: { id },
      data: {
        ...(data.title !== undefined && { title: data.title }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.headcount !== undefined && { headcount: data.headcount }),
        ...(data.allocationPercentage !== undefined && {
          allocationPercentage: data.allocationPercentage,
        }),
        ...(data.dateRangeStart !== undefined && {
          dateRangeStart: data.dateRangeStart,
        }),
        ...(data.dateRangeEnd !== undefined && { dateRangeEnd: data.dateRangeEnd }),
        ...(data.workMode !== undefined && { workMode: data.workMode }),
        ...(data.location !== undefined && { location: data.location }),
        ...(data.shift !== undefined && { shift: data.shift }),
        ...(data.priority !== undefined && { priority: data.priority }),
        ...(data.billingStatus !== undefined && { billingStatus: data.billingStatus }),
        ...(data.businessJustification !== undefined && {
          businessJustification: data.businessJustification,
        }),
        ...(data.expectedFulfillmentDate !== undefined && {
          expectedFulfillmentDate: data.expectedFulfillmentDate,
        }),
        ...(data.status !== undefined && { status: data.status }),
        ...(data.experienceRange !== undefined && {
          experienceRange: data.experienceRange,
        }),
      },
    });

    return classToPlain(updated) as any;
  }

  async addMandatorySkill(
    id: string,
    body: { skillId: string; mandatory: boolean; minimumProficiency: number },
  ) {
    const resourceRequest = await this.prisma.resourceRequest.findUnique({
      where: { id },
    });

    if (!resourceRequest) {
      throw new NotFoundException('Resource request not found');
    }

    const resourceRequestSkill = await this.prisma.resourceRequestSkill.create({
      data: {
        resourceRequestId: id,
        skillId: body.skillId,
        mandatory: body.mandatory,
        minimumProficiency: body.minimumProficiency,
      },
    });

    return classToPlain(resourceRequestSkill) as any;
  }

  async updateRequestSkill(
    id: string,
    skillId: string,
    body: { minimumProficiency?: number; mandatory?: boolean },
  ) {
    const resourceRequestSkill = await this.prisma.resourceRequestSkill.findFirst({
      where: {
        resourceRequestId: id,
        skillId,
      },
    });

    if (!resourceRequestSkill) {
      throw new NotFoundException('Resource request skill not found');
    }

    const updated = await this.prisma.resourceRequestSkill.update({
      where: { id: resourceRequestSkill.id },
      data: {
        ...(body.minimumProficiency !== undefined && {
          minimumProficiency: body.minimumProficiency,
        }),
        ...(body.mandatory !== undefined && { mandatory: body.mandatory }),
      },
    });

    return classToPlain(updated) as any;
  }

  async removeRequestSkill(
    id: string,
    skillId: string,
    mandatory: boolean,
  ) {
    const resourceRequestSkill = await this.prisma.resourceRequestSkill.findFirst({
      where: {
        resourceRequestId: id,
        skillId,
        mandatory,
      },
    });

    if (!resourceRequestSkill) {
      throw new NotFoundException('Resource request skill not found');
    }

    await this.prisma.resourceRequestSkill.delete({
      where: { id: resourceRequestSkill.id },
    });

    return { success: true };
  }
}