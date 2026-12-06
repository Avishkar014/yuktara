jest.mock('@nestjs/common', () => ({
  Injectable: () => (target: unknown) => target,
  NotFoundException: class NotFoundException extends Error {},
}));
jest.mock('../prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

import { RequestStatus, SkillGapSeverity } from '@prisma/client';
import { calculateSkillGaps } from './skill-gap.service';

const requirement = (
  overrides: Partial<{
    skillId: string;
    mandatory: boolean;
    minimumProficiency: number;
    skillName: string;
    category: string;
    projectName: string;
    requestTitle: string;
    requiredDomain: string | null;
    status: RequestStatus;
  }> = {},
) => ({
  skillId: overrides.skillId ?? 'skill-typescript',
  mandatory: overrides.mandatory ?? true,
  minimumProficiency: overrides.minimumProficiency ?? 4,
  skill: {
    id: overrides.skillId ?? 'skill-typescript',
    name: overrides.skillName ?? 'TypeScript',
    category: overrides.category ?? 'Programming languages',
  },
  resourceRequest: {
    id: 'request-1',
    title: overrides.requestTitle ?? 'Senior Backend Engineer',
    requiredDomain:
      overrides.requiredDomain === undefined
        ? 'Digital products'
        : overrides.requiredDomain,
    status: overrides.status ?? RequestStatus.APPROVED,
    project: {
      id: 'project-1',
      name: overrides.projectName ?? 'Digital Harbor',
    },
  },
});

describe('calculateSkillGaps', () => {
  it('marks a missing employee skill as high severity with an explanation', () => {
    const result = calculateSkillGaps({
      employeeId: 'employee-1',
      employeeName: 'Asha Rao',
      careerInterests: null,
      domainExperiences: [],
      employeeSkills: [],
      requirements: [requirement()],
    });

    expect(result.gaps).toHaveLength(1);
    expect(result.gaps[0]).toMatchObject({
      currentProficiency: 0,
      targetProficiency: 4,
      proficiencyGap: 4,
      severity: SkillGapSeverity.HIGH,
      careerInterestAligned: false,
      domainExperienceRelevant: false,
    });
    expect(result.gaps[0].explanation).toContain(
      'Asha Rao has no recorded TypeScript skill',
    );
    expect(result.gaps[0].explanation).toContain('Digital Harbor');
    expect(result.summary).toEqual({ high: 1, medium: 0, low: 0, total: 1 });
  });

  it('compares recorded proficiency and assigns medium severity to a two-level gap', () => {
    const result = calculateSkillGaps({
      employeeId: 'employee-1',
      employeeName: 'Asha Rao',
      careerInterests: null,
      domainExperiences: [],
      employeeSkills: [
        { skillId: 'skill-typescript', proficiencyLevel: 2 },
      ],
      requirements: [requirement()],
    });

    expect(result.gaps[0]).toMatchObject({
      currentProficiency: 2,
      proficiencyGap: 2,
      severity: SkillGapSeverity.MEDIUM,
    });
  });

  it('assigns low severity to a one-level gap and excludes matching skills', () => {
    const result = calculateSkillGaps({
      employeeId: 'employee-1',
      employeeName: 'Asha Rao',
      careerInterests: null,
      domainExperiences: [],
      employeeSkills: [
        { skillId: 'skill-typescript', proficiencyLevel: 3 },
        { skillId: 'skill-react', proficiencyLevel: 3 },
      ],
      requirements: [
        requirement(),
        requirement({
          skillId: 'skill-react',
          skillName: 'React',
          minimumProficiency: 3,
        }),
      ],
    });

    expect(result.gaps).toHaveLength(1);
    expect(result.gaps[0]).toMatchObject({
      skillName: 'TypeScript',
      severity: SkillGapSeverity.LOW,
    });
  });

  it('uses career interests and domain experience as explainable context', () => {
    const result = calculateSkillGaps({
      employeeId: 'employee-1',
      employeeName: 'Asha Rao',
      careerInterests: 'TypeScript and cloud platform engineering',
      domainExperiences: [{ domain: 'Digital products' }],
      employeeSkills: [
        { skillId: 'skill-typescript', proficiencyLevel: 2 },
      ],
      requirements: [requirement()],
    });

    expect(result.gaps[0].careerInterestAligned).toBe(true);
    expect(result.gaps[0].domainExperienceRelevant).toBe(true);
    expect(result.gaps[0].suggestedPriority).toBe(1);
    expect(result.gaps[0].explanation).toContain('career interests');
    expect(result.gaps[0].explanation).toContain('relevant domain experience');
  });

  it('excludes rejected, cancelled, and expired request requirements', () => {
    const result = calculateSkillGaps({
      employeeId: 'employee-1',
      employeeName: 'Asha Rao',
      careerInterests: null,
      domainExperiences: [],
      employeeSkills: [],
      requirements: [
        requirement({ status: RequestStatus.REJECTED }),
        requirement({ status: RequestStatus.CANCELLED }),
        requirement({ status: RequestStatus.EXPIRED }),
      ],
    });

    expect(result.gaps).toEqual([]);
    expect(result.summary.total).toBe(0);
  });
});
