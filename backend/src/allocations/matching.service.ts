import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
// Value import (not `import type`) so emitDecoratorMetadata records the
// PrismaService class for Nest constructor injection.
import { PrismaService } from '../prisma/prisma.service';

export type MatchCriterion = {
  key:
    | 'mandatorySkill'
    | 'proficiency'
    | 'availability'
    | 'experience'
    | 'domain'
    | 'locationWorkMode'
    | 'certification'
    | 'preference';
  label: string;
  weight: number;
  score: number;
  eligible: boolean;
  available: boolean;
  explanation: string;
};

export type MatchingCandidate = {
  employee: {
    id: string;
    employeeNumber: string;
    firstName: string;
    lastName: string;
    title: string | null;
    workMode: string;
    shift: string | null;
    location: string | null;
    availabilityPercentage: number;
    hireDate: string;
  };
  score: number;
  eligible: boolean;
  capacityAvailable: number;
  criteria: MatchCriterion[];
  matchedSkills: Array<{
    skillId: string;
    skillName: string;
    requiredProficiency: number;
    actualProficiency: number;
    yearsOfExperience: number | null;
  }>;
  missingSkills: Array<{ skillId: string; skillName: string; requiredProficiency: number }>;
  employmentDateEligible: boolean;
  alreadyAllocated: boolean;
  existingAllocationIds: string[];
};

@Injectable()
export class MatchingService {
  constructor(private readonly prisma: PrismaService) {}

  async findCandidates(
    resourceRequestId: string,
    client: Pick<PrismaService, 'resourceRequest' | 'employee'> = this.prisma,
  ): Promise<{
    resourceRequestId: string;
    candidates: MatchingCandidate[];
  }> {
    const request = await client.resourceRequest.findUnique({
      where: { id: resourceRequestId },
      include: {
        resourceRequestSkills: { include: { skill: true } },
      },
    });

    if (!request) throw new NotFoundException('Resource request not found');
    if (request.status !== 'APPROVED') {
      throw new BadRequestException(
        'Employee matching is only available for approved resource requests',
      );
    }

    const mandatory = request.resourceRequestSkills.filter((skill) => skill.mandatory);
    const employees = await client.employee.findMany({
      where: { status: 'ACTIVE' },
      select: {
        id: true,
        employeeNumber: true,
        firstName: true,
        lastName: true,
        title: true,
        workMode: true,
        shift: true,
        location: true,
        availabilityPercentage: true,
        hireDate: true,
        skills: {
          include: { skill: true },
        },
        certifications: {
          select: { id: true, name: true, expiryDate: true, status: true },
        },
        domainExperiences: {
          select: { id: true, domain: true, yearsOfExperience: true },
        },
        preference: {
          select: {
            preferredLocations: true,
            preferredWorkModes: true,
            preferredDomains: true,
            preferredRoles: true,
          },
        },
        allocations: {
          where: {
            status: { in: ['PENDING', 'CONFIRMED'] },
            startDate: { lte: request.dateRangeEnd },
            OR: [{ endDate: null }, { endDate: { gte: request.dateRangeStart } }],
          },
          select: {
            id: true,
            resourceRequestId: true,
            allocationPercentage: true,
          },
        },
      },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }, { id: 'asc' }],
    });

    const candidates = employees.map((employee) => {
      const employeeSkills = new Map(
        employee.skills.map((skill) => [skill.skillId, skill]),
      );
      const matchedSkills = mandatory
        .map((required) => {
          const actual = employeeSkills.get(required.skillId);
          return actual
            ? {
                skillId: required.skillId,
                skillName: required.skill.name,
                requiredProficiency: required.minimumProficiency,
                actualProficiency: actual.proficiencyLevel,
                yearsOfExperience: actual.yearsOfExperience ?? null,
              }
            : null;
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);
      const missingSkills = mandatory
        .filter((required) => {
          const actual = employeeSkills.get(required.skillId);
          return !actual || actual.proficiencyLevel < required.minimumProficiency;
        })
        .map((required) => ({
          skillId: required.skillId,
          skillName: required.skill.name,
          requiredProficiency: required.minimumProficiency,
        }));

      const mandatoryEligible = missingSkills.length === 0;
      const requiredPercentage = request.allocationPercentage;
      const committedPercentage = employee.allocations.reduce(
        (total, allocation) => total + allocation.allocationPercentage,
        0,
      );
      const capacityAvailable = Math.max(
        0,
        Math.min(100, employee.availabilityPercentage) - committedPercentage,
      );
      const experienceMinimum = request.experienceRange
        ? Number.parseInt(request.experienceRange.match(/\d+/)?.[0] ?? '', 10)
        : null;
      const experienceEligible =
        experienceMinimum === null ||
        (mandatory.length > 0 &&
          matchedSkills.length === mandatory.length &&
          matchedSkills.every(
            (skill) =>
              skill.yearsOfExperience !== null &&
              skill.yearsOfExperience >= experienceMinimum,
          ));
      const certificationEligible =
        !request.mandatoryCertificationName ||
        employee.certifications.some(
          (certification) =>
            certification.name.toLowerCase() ===
              request.mandatoryCertificationName!.toLowerCase() &&
            certification.status === 'ACTIVE' &&
            certification.expiryDate >= request.dateRangeEnd,
        );
      const hireDate = employee.hireDate ?? request.dateRangeStart;
      const employmentDateEligible = request.dateRangeStart >= hireDate;
      const existingAllocationIds = employee.allocations
        .filter(
          (allocation) =>
            allocation.resourceRequestId === resourceRequestId,
        )
        .map((allocation) => allocation.id);
      const alreadyAllocated = existingAllocationIds.length > 0;
      const available = capacityAvailable >= requiredPercentage;
      const proficiencyScore =
        mandatory.length === 0
          ? 0
          : matchedSkills.reduce(
              (total, skill) =>
                total +
                Math.min(1, skill.actualProficiency / skill.requiredProficiency),
              0,
            ) / mandatory.length;
      const locationMatch =
        !request.location ||
        !employee.location ||
        employee.location.toLowerCase() === request.location.toLowerCase();
      const workModeMatch = employee.workMode === request.workMode;
      const domainMatch = request.requiredDomain
        ? employee.domainExperiences.some(
            (experience) =>
              experience.domain.toLowerCase() === request.requiredDomain!.toLowerCase(),
          )
        : false;
      const preferenceComparisons: Array<{ label: string; matched: boolean }> = [];
      const preference = employee.preference;
      if (preference?.preferredLocations.length && request.location) {
        preferenceComparisons.push({
          label: 'location',
          matched: preference.preferredLocations.some(
            (location) => location.toLowerCase() === request.location.toLowerCase(),
          ),
        });
      }
      if (preference?.preferredWorkModes.length) {
        preferenceComparisons.push({
          label: 'work mode',
          matched: preference.preferredWorkModes.includes(request.workMode),
        });
      }
      if (preference?.preferredDomains.length && request.requiredDomain) {
        preferenceComparisons.push({
          label: 'domain',
          matched: preference.preferredDomains.some(
            (domain) => domain.toLowerCase() === request.requiredDomain!.toLowerCase(),
          ),
        });
      }
      if (preference?.preferredRoles.length && request.title) {
        preferenceComparisons.push({
          label: 'role',
          matched: preference.preferredRoles.some(
            (role) => role.toLowerCase() === request.title.toLowerCase(),
          ),
        });
      }
      const matchedPreferences = preferenceComparisons.filter((item) => item.matched);
      const preferenceScore = preferenceComparisons.length
        ? Math.round(
            (matchedPreferences.length / preferenceComparisons.length) * 5 * 100,
          ) / 100
        : 0;
      const preferenceExplanation = preferenceComparisons.length
        ? `Matched preferences: ${matchedPreferences.map((item) => item.label).join(', ') || 'none'}. Compared ${preferenceComparisons.map((item) => item.label).join(', ')}.`
        : 'No comparable employee preferences were supplied.';

      const criteria: MatchCriterion[] = [
        {
          key: 'mandatorySkill',
          label: 'Mandatory skills',
          weight: 30,
          score: mandatoryEligible ? 30 : 0,
          eligible: mandatoryEligible,
          available: true,
          explanation: mandatoryEligible
            ? 'All mandatory skills meet the requested proficiency.'
            : `Missing or below proficiency: ${missingSkills.map((skill) => skill.skillName).join(', ')}`,
        },
        {
          key: 'proficiency',
          label: 'Proficiency',
          weight: 20,
          score: Math.round(proficiencyScore * 20 * 100) / 100,
          eligible: mandatoryEligible,
          available: mandatory.length > 0,
          explanation:
            mandatory.length > 0
              ? 'Calculated from requested mandatory skill proficiency.'
              : 'No mandatory proficiency requirements were supplied.',
        },
        {
          key: 'availability',
          label: 'Availability',
          weight: 20,
          score: available ? 20 : 0,
          eligible: available,
          available: true,
          explanation: `${capacityAvailable}% capacity is available for the requested period.`,
        },
        {
          key: 'experience',
          label: 'Relevant experience',
          weight: 10,
          score: experienceMinimum === null ? 0 : experienceEligible ? 10 : 0,
          eligible: experienceEligible,
          available: experienceMinimum !== null,
          explanation: experienceMinimum === null
            ? 'No experience minimum was supplied.'
            : `${experienceMinimum}+ years is required on each mandatory skill.`,
        },
        {
          key: 'domain',
          label: 'Domain experience',
          weight: 5,
          score: domainMatch ? 5 : 0,
          eligible: true,
          available: Boolean(request.requiredDomain),
          explanation: !request.requiredDomain
            ? 'No required domain was supplied.'
            : domainMatch
              ? `Employee has experience in ${request.requiredDomain}.`
              : 'Employee has no matching domain experience.',
        },
        {
          key: 'locationWorkMode',
          label: 'Location / work mode',
          weight: 5,
          score: workModeMatch && locationMatch ? 5 : 0,
          eligible: true,
          available: true,
          explanation: `${workModeMatch ? 'Work mode matches' : 'Work mode differs'}; ${locationMatch ? 'location is compatible' : 'location differs'}.`,
        },
        {
          key: 'certification',
          label: 'Certification',
          weight: 5,
          score: request.mandatoryCertificationName && certificationEligible ? 5 : 0,
          eligible: certificationEligible,
          available: Boolean(request.mandatoryCertificationName),
          explanation: request.mandatoryCertificationName
            ? certificationEligible
              ? 'An active certification remains valid through the request end date.'
              : 'The required certification is missing, inactive, or expired.'
            : 'No mandatory certification requirement was supplied.',
        },
        {
          key: 'preference',
          label: 'Employee preference',
          weight: 5,
          score: preferenceScore,
          eligible: true,
          available: preferenceComparisons.length > 0,
          explanation: preferenceExplanation,
        },
      ];

      const eligible =
        mandatoryEligible &&
        available &&
        experienceEligible &&
        certificationEligible &&
        employmentDateEligible;
      const score = Math.round(
        criteria.reduce((total, criterion) => total + criterion.score, 0) * 100,
      ) / 100;

      return {
        employee: {
          id: employee.id,
          employeeNumber: employee.employeeNumber,
          firstName: employee.firstName,
          lastName: employee.lastName,
          title: employee.title,
          workMode: employee.workMode,
          shift: employee.shift,
          location: employee.location,
          availabilityPercentage: employee.availabilityPercentage,
          hireDate: hireDate.toISOString(),
        },
        score,
        eligible,
        capacityAvailable,
        criteria,
        matchedSkills,
        missingSkills,
        employmentDateEligible,
        alreadyAllocated,
        existingAllocationIds,
      };
    });

    candidates.sort(
      (left, right) =>
        Number(right.eligible) - Number(left.eligible) ||
        right.score - left.score ||
        left.employee.lastName.localeCompare(right.employee.lastName) ||
        left.employee.firstName.localeCompare(right.employee.firstName) ||
        left.employee.id.localeCompare(right.employee.id),
    );

    return { resourceRequestId, candidates };
  }
}
