import { Injectable, NotFoundException } from '@nestjs/common';
import {
  Prisma,
  RequestStatus,
  SkillGapSeverity,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedUser } from '../auth/auth.types';
import { SkillGapAnalysisResponseDto } from './learning-response.dto';

type RequirementRecord = {
  skillId: string;
  mandatory: boolean;
  minimumProficiency: number;
  resourceRequest: {
    id: string;
    title: string;
    requiredDomain: string | null;
    status: RequestStatus;
    project: { id: string; name: string };
  };
  skill: { id: string; name: string; category: string };
};

export type SkillGapCalculationInput = {
  employeeId: string;
  employeeName: string;
  careerInterests: string | null;
  domainExperiences: Array<{ domain: string }>;
  employeeSkills: Array<{
    skillId: string;
    proficiencyLevel: number;
  }>;
  requirements: RequirementRecord[];
};

const terminalRequestStatuses: RequestStatus[] = [
  RequestStatus.REJECTED,
  RequestStatus.CANCELLED,
  RequestStatus.EXPIRED,
];

export function calculateSkillGaps(
  input: SkillGapCalculationInput,
): SkillGapAnalysisResponseDto {
  const employeeSkills = new Map(
    input.employeeSkills.map((record) => [record.skillId, record.proficiencyLevel]),
  );
  const grouped = new Map<string, RequirementRecord[]>();

  for (const requirement of input.requirements) {
    if (terminalRequestStatuses.includes(requirement.resourceRequest.status)) continue;
    const records = grouped.get(requirement.skillId) ?? [];
    records.push(requirement);
    grouped.set(requirement.skillId, records);
  }

  const gaps = [...grouped.entries()]
    .map(([skillId, requirements]) => {
      const skill = requirements[0].skill;
      const currentProficiency = employeeSkills.get(skillId) ?? 0;
      const targetProficiency = Math.max(
        ...requirements.map((record) => record.minimumProficiency),
      );
      const proficiencyGap = Math.max(0, targetProficiency - currentProficiency);
      const severity =
        currentProficiency === 0 || proficiencyGap >= 3
          ? SkillGapSeverity.HIGH
          : proficiencyGap === 2
            ? SkillGapSeverity.MEDIUM
            : SkillGapSeverity.LOW;

      const interestText = (input.careerInterests ?? '').toLowerCase();
      const careerInterestAligned =
        interestText.includes(skill.name.toLowerCase()) ||
        interestText.includes(skill.category.toLowerCase());

      const employeeDomains = new Set(
        input.domainExperiences.map((record) => record.domain.trim().toLowerCase()),
      );
      const domainExperienceRelevant = requirements.some((record) => {
        const requiredDomain = record.resourceRequest.requiredDomain?.trim().toLowerCase();
        return requiredDomain ? employeeDomains.has(requiredDomain) : false;
      });

      const sourceText = requirements
        .map(
          (record) =>
            `${record.resourceRequest.project.name} / ${record.resourceRequest.title}`,
        )
        .filter((value, index, values) => values.indexOf(value) === index)
        .join(', ');
      const requirementLabel = requirements.some((record) => record.mandatory)
        ? 'required'
        : 'preferred';
      const currentText =
        currentProficiency === 0
          ? `${input.employeeName} has no recorded ${skill.name} skill`
          : `${input.employeeName} has ${skill.name} proficiency ${currentProficiency}/5`;
      const context: string[] = [];
      if (careerInterestAligned) {
        context.push(`the skill aligns with the employee's career interests`);
      }
      if (domainExperienceRelevant) {
        context.push(
          `the employee has relevant domain experience (${input.domainExperiences
            .map((record) => record.domain)
            .join(', ')})`,
        );
      }
      const explanation = `${skill.name} is ${requirementLabel} at proficiency ${targetProficiency}/5 by ${sourceText}; ${currentText}.${context.length ? ` ${context.join('; ')}.` : ''}`;

      let suggestedPriority =
        severity === SkillGapSeverity.HIGH
          ? 1
          : severity === SkillGapSeverity.MEDIUM
            ? 2
            : 3;
      if (careerInterestAligned || domainExperienceRelevant) {
        suggestedPriority = Math.max(1, suggestedPriority - 1);
      }

      return {
        employeeId: input.employeeId,
        skillId,
        skillName: skill.name,
        skillCategory: skill.category,
        currentProficiency,
        targetProficiency,
        proficiencyGap,
        severity,
        suggestedPriority,
        explanation,
        careerInterestAligned,
        domainExperienceRelevant,
        sources: requirements.map((record) => ({
          resourceRequestId: record.resourceRequest.id,
          resourceRequestTitle: record.resourceRequest.title,
          projectName: record.resourceRequest.project.name,
          mandatory: record.mandatory,
          minimumProficiency: record.minimumProficiency,
          requiredDomain: record.resourceRequest.requiredDomain,
        })),
      };
    })
    .filter((gap) => gap.proficiencyGap > 0)
    .sort(
      (left, right) =>
        right.proficiencyGap - left.proficiencyGap ||
        left.skillName.localeCompare(right.skillName),
    );

  return {
    employeeId: input.employeeId,
    employeeName: input.employeeName,
    gaps,
    summary: {
      high: gaps.filter((gap) => gap.severity === SkillGapSeverity.HIGH).length,
      medium: gaps.filter((gap) => gap.severity === SkillGapSeverity.MEDIUM).length,
      low: gaps.filter((gap) => gap.severity === SkillGapSeverity.LOW).length,
      total: gaps.length,
    },
  };
}

@Injectable()
export class SkillGapService {
  constructor(private readonly prisma: PrismaService) {}

  private canManage(actor: AuthenticatedUser) {
    return (
      actor.permissions.includes('learning.recommendations.manage') &&
      actor.roles.some((role) =>
        ['LEARNING_AND_DEVELOPMENT', 'LEARNING_DEVELOPMENT', 'ADMIN'].includes(
          role,
        ),
      )
    );
  }

  async analyze(
    employeeId: string,
    actor: AuthenticatedUser,
    resourceRequestId?: string,
  ) {
    if (!actor.employeeId && !this.canManage(actor)) {
      throw new NotFoundException('Employee skill-gap analysis not found');
    }
    if (actor.employeeId && actor.employeeId !== employeeId && !this.canManage(actor)) {
      throw new NotFoundException('Employee skill-gap analysis not found');
    }

    const employee = await this.prisma.employee.findUnique({
      where: { id: employeeId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        careerInterests: true,
        skills: {
          select: { skillId: true, proficiencyLevel: true },
        },
        domainExperiences: {
          select: { domain: true },
        },
      },
    });
    if (!employee) throw new NotFoundException('Employee not found');

    const requirements = await this.prisma.resourceRequestSkill.findMany({
      where: resourceRequestId
        ? { resourceRequestId }
        : undefined,
      include: {
        skill: {
          select: { id: true, name: true, category: true },
        },
        resourceRequest: {
          select: {
            id: true,
            title: true,
            requiredDomain: true,
            status: true,
            project: { select: { id: true, name: true } },
          },
        },
      },
    });

    return calculateSkillGaps({
      employeeId: employee.id,
      employeeName: `${employee.firstName} ${employee.lastName}`,
      careerInterests: employee.careerInterests,
      domainExperiences: employee.domainExperiences,
      employeeSkills: employee.skills,
      requirements,
    });
  }
}
