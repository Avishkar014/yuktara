import type { PrismaService } from '../prisma/prisma.service';
jest.mock('@nestjs/common', () => ({
  Injectable: () => (target: any) => target,
  BadRequestException: class BadRequestException extends Error {},
  NotFoundException: class NotFoundException extends Error {},
}));
jest.mock('../prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));
import { MatchingService } from './matching.service';

describe('MatchingService', () => {
  const request = {
    id: 'request-1',
    title: 'Engineer',
    status: 'APPROVED',
    allocationPercentage: 40,
    dateRangeStart: new Date('2027-01-01'),
    dateRangeEnd: new Date('2027-01-31'),
    workMode: 'REMOTE',
    location: 'Bengaluru',
    resourceRequestSkills: [
      { skillId: 'skill-1', mandatory: true, minimumProficiency: 4, skill: { id: 'skill-1', name: 'TypeScript' } },
    ],
  };

  const employee = (overrides: Record<string, unknown> = {}) => ({
    id: 'employee-1',
    employeeNumber: 'E-001',
    firstName: 'Ada',
    lastName: 'Lovelace',
    title: 'Engineer',
    workMode: 'REMOTE',
    shift: 'MORNING',
    location: 'Bengaluru',
    availabilityPercentage: 100,
    hireDate: new Date('2020-01-01'),
    skills: [{
      skillId: 'skill-1',
      proficiencyLevel: 5,
      yearsOfExperience: 3,
      skill: { id: 'skill-1', name: 'TypeScript' },
    }],
    certifications: [],
    allocations: [],
    domainExperiences: [],
    preference: null,
    ...overrides,
  });

  it('returns deterministic eligible candidates with explainable criteria', async () => {
    const prisma = {
      resourceRequest: { findUnique: jest.fn().mockResolvedValue(request) },
      employee: { findMany: jest.fn().mockResolvedValue([employee()]) },
    };
    const service = new MatchingService(prisma as unknown as PrismaService);

    const first = await service.findCandidates('request-1');
    const second = await service.findCandidates('request-1');

    expect(first).toEqual(second);
    expect(first.candidates[0]).toMatchObject({
      eligible: true,
      score: 75,
      matchedSkills: [{ skillId: 'skill-1', actualProficiency: 5 }],
    });
    expect(first.candidates[0].criteria).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: 'mandatorySkill', score: 30 }),
        expect.objectContaining({ key: 'proficiency', score: 20 }),
        expect.objectContaining({ key: 'availability', score: 20 }),
      ]),
    );
  });

  it('excludes missing and insufficient mandatory skills', async () => {
    const prisma = {
      resourceRequest: { findUnique: jest.fn().mockResolvedValue(request) },
      employee: {
        findMany: jest.fn().mockResolvedValue([
          employee({ id: 'missing', skills: [] }),
          employee({
            id: 'insufficient',
            skills: [{ skillId: 'skill-1', proficiencyLevel: 3, yearsOfExperience: 3, skill: { id: 'skill-1', name: 'TypeScript' } }],
          }),
        ]),
      },
    };
    const service = new MatchingService(prisma as unknown as PrismaService);

    const result = await service.findCandidates('request-1');

    expect(result.candidates.every((candidate) => !candidate.eligible)).toBe(true);
    expect(result.candidates.map((candidate) => candidate.missingSkills[0].skillId)).toEqual(['skill-1', 'skill-1']);
  });

  it('excludes candidates without enough overlapping capacity', async () => {
    const prisma = {
      resourceRequest: { findUnique: jest.fn().mockResolvedValue(request) },
      employee: {
        findMany: jest.fn().mockResolvedValue([
          employee({
            allocations: [{ allocationPercentage: 70 }],
          }),
        ]),
      },
    };
    const service = new MatchingService(prisma as unknown as PrismaService);

    const result = await service.findCandidates('request-1');

    expect(result.candidates[0]).toMatchObject({ eligible: false, capacityAvailable: 30 });
  });

  it('keeps employees without matching data eligible and gives neutral zero bonuses', async () => {
    const prisma = {
      resourceRequest: { findUnique: jest.fn().mockResolvedValue({ ...request, requiredDomain: 'Banking' }) },
      employee: { findMany: jest.fn().mockResolvedValue([employee()]) },
    };
    const service = new MatchingService(prisma as unknown as PrismaService);
    const result = await service.findCandidates('request-1');

    expect(result.candidates[0].eligible).toBe(true);
    expect(result.candidates[0].criteria).toEqual(expect.arrayContaining([
      expect.objectContaining({ key: 'domain', score: 0, eligible: true }),
      expect.objectContaining({ key: 'preference', score: 0, eligible: true }),
    ]));
  });

  it('awards the domain bonus for matching domain experience', async () => {
    const prisma = {
      resourceRequest: { findUnique: jest.fn().mockResolvedValue({ ...request, requiredDomain: 'Banking' }) },
      employee: {
        findMany: jest.fn().mockResolvedValue([
          employee({ domainExperiences: [{ id: 'de-1', domain: 'banking', yearsOfExperience: 5 }] }),
        ]),
      },
    };
    const service = new MatchingService(prisma as unknown as PrismaService);
    const result = await service.findCandidates('request-1');

    expect(result.candidates[0].eligible).toBe(true);
    expect(result.candidates[0].criteria).toEqual(expect.arrayContaining([
      expect.objectContaining({ key: 'domain', score: 5 }),
    ]));
  });

  it('awards proportional preference bonuses without rejecting non-matches', async () => {
    const prisma = {
      resourceRequest: { findUnique: jest.fn().mockResolvedValue({ ...request, requiredDomain: 'Banking' }) },
      employee: {
        findMany: jest.fn().mockResolvedValue([
          employee({
            preference: {
              preferredLocations: ['Bengaluru'],
              preferredWorkModes: ['ON_SITE'],
              preferredDomains: ['Retail'],
              preferredRoles: ['Engineer'],
            },
          }),
        ]),
      },
    };
    const service = new MatchingService(prisma as unknown as PrismaService);
    const result = await service.findCandidates('request-1');

    expect(result.candidates[0].eligible).toBe(true);
    expect(result.candidates[0].criteria).toEqual(expect.arrayContaining([
      expect.objectContaining({ key: 'preference', score: 2.5 }),
    ]));
  });

  it('keeps expired mandatory certifications ineligible regardless of matching bonuses', async () => {
    const prisma = {
      resourceRequest: {
        findUnique: jest.fn().mockResolvedValue({
          ...request,
          requiredDomain: 'Banking',
          mandatoryCertificationName: 'AWS',
        }),
      },
      employee: {
        findMany: jest.fn().mockResolvedValue([
          employee({
            certifications: [{ id: 'cert-1', name: 'AWS', expiryDate: new Date('2026-12-31'), status: 'ACTIVE' }],
            domainExperiences: [{ id: 'de-1', domain: 'Banking', yearsOfExperience: 5 }],
          }),
        ]),
      },
    };
    const service = new MatchingService(prisma as unknown as PrismaService);
    const result = await service.findCandidates('request-1');

    expect(result.candidates[0].eligible).toBe(false);
    expect(result.candidates[0].criteria).toEqual(expect.arrayContaining([
      expect.objectContaining({ key: 'certification', eligible: false }),
      expect.objectContaining({ key: 'domain', score: 5 }),
    ]));
  });

  it('rejects matching for requests that have not been approved', async () => {
    const prisma = {
      resourceRequest: {
        findUnique: jest.fn().mockResolvedValue({
          ...request,
          status: 'SUBMITTED',
        }),
      },
      employee: { findMany: jest.fn() },
    };
    const service = new MatchingService(prisma as unknown as PrismaService);

    await expect(service.findCandidates('request-1')).rejects.toThrow(
      'Employee matching is only available for approved resource requests',
    );
    expect(prisma.employee.findMany).not.toHaveBeenCalled();
  });

  it('rejects employees whose hire date is after the request starts', async () => {
    const prisma = {
      resourceRequest: { findUnique: jest.fn().mockResolvedValue(request) },
      employee: {
        findMany: jest.fn().mockResolvedValue([
          employee({ hireDate: new Date('2027-02-01') }),
        ]),
      },
    };
    const service = new MatchingService(prisma as unknown as PrismaService);

    const result = await service.findCandidates('request-1');

    expect(result.candidates[0]).toMatchObject({
      eligible: false,
      employmentDateEligible: false,
    });
  });

  it('identifies an active allocation for the same resource request', async () => {
    const prisma = {
      resourceRequest: { findUnique: jest.fn().mockResolvedValue(request) },
      employee: {
        findMany: jest.fn().mockResolvedValue([
          employee({
            allocations: [
              {
                id: 'allocation-1',
                resourceRequestId: 'request-1',
                allocationPercentage: 40,
              },
            ],
          }),
        ]),
      },
    };
    const service = new MatchingService(prisma as unknown as PrismaService);

    const result = await service.findCandidates('request-1');

    expect(result.candidates[0]).toMatchObject({
      alreadyAllocated: true,
      existingAllocationIds: ['allocation-1'],
    });
  });
});
