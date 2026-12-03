jest.mock('@nestjs/common', () => ({
  Injectable: () => (target: any) => target,
  BadRequestException: class BadRequestException extends Error {},
  ConflictException: class ConflictException extends Error {},
  NotFoundException: class NotFoundException extends Error {},
}));

jest.mock('../prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { ProjectsService } from './projects.service';
import { PrismaService } from '../prisma/prisma.service';

const buildPrisma = (overrides: Record<string, unknown> = {}) => ({
  project: {
    findMany: jest.fn().mockResolvedValue([]),
    count: jest.fn().mockResolvedValue(0),
    findUnique: jest.fn().mockResolvedValue(null),
    findFirst: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockImplementation(({ data, include }: any) =>
      Promise.resolve({
        id: 'project-new',
        ...data,
        _count: { resourceRequests: 0 },
      }),
    ),
    update: jest.fn().mockImplementation(({ where, data }: any) =>
      Promise.resolve({
        id: where.id,
        name: 'Existing',
        code: null,
        customer: null,
        description: null,
        startDate: null,
        endDate: null,
        status: 'ACTIVE',
        ...data,
        _count: { resourceRequests: 2 },
      }),
    ),
    ...overrides,
  },
  $transaction: jest.fn((operations) => Promise.all(operations)),
});

describe('ProjectsService', () => {
  it('returns projects with request counts and safe display defaults', async () => {
    const prisma = {
      project: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'project-1',
            name: 'Digital Harbor',
            code: null,
            customer: null,
            description: null,
            startDate: null,
            endDate: null,
            status: 'ACTIVE',
            _count: { resourceRequests: 3 },
          },
        ]),
        count: jest.fn().mockResolvedValue(1),
      },
      $transaction: jest.fn((operations) => Promise.all(operations)),
    };
    const service = new ProjectsService(prisma as unknown as PrismaService);

    const result = await service.listProjects();

    expect(result.data[0]).toEqual(
      expect.objectContaining({
        id: 'project-1',
        code: 'project-1',
        customer: 'Internal',
        resourceRequestCount: 3,
      }),
    );
  });

  it('creates a project with normalized fields and display mapping', async () => {
    const prisma = buildPrisma();
    const service = new ProjectsService(prisma as unknown as PrismaService);

    const result = await service.createProject({
      name: '  Digital Harbor  ',
      code: ' DH-001 ',
      customer: ' Acme ',
      description: ' Operations platform ',
      startDate: new Date('2026-01-01'),
      endDate: new Date('2026-12-31'),
      status: 'PLANNING',
    });

    expect(prisma.project.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          name: 'Digital Harbor',
          code: 'DH-001',
          customer: 'Acme',
          description: 'Operations platform',
          status: 'PLANNING',
        }),
      }),
    );
    expect(result).toEqual(
      expect.objectContaining({
        id: 'project-new',
        name: 'Digital Harbor',
        code: 'DH-001',
        resourceRequestCount: 0,
      }),
    );
  });

  it('rejects creation when the end date precedes the start date', async () => {
    const prisma = buildPrisma();
    const service = new ProjectsService(prisma as unknown as PrismaService);

    await expect(
      service.createProject({
        name: 'Digital Harbor',
        startDate: new Date('2026-12-31'),
        endDate: new Date('2026-01-01'),
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.project.create).not.toHaveBeenCalled();
  });

  it('rejects creation when the code is already used by another project', async () => {
    const prisma = buildPrisma({
      findFirst: jest.fn().mockResolvedValue({ id: 'other-project' }),
    });
    const service = new ProjectsService(prisma as unknown as PrismaService);

    await expect(
      service.createProject({ name: 'Digital Harbor', code: 'DH-001' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.project.create).not.toHaveBeenCalled();
  });

  it('returns a single project or throws when it does not exist', async () => {
    const missing = buildPrisma();
    const missingService = new ProjectsService(
      missing as unknown as PrismaService,
    );
    await expect(missingService.getProject('nope')).rejects.toBeInstanceOf(
      NotFoundException,
    );

    const prisma = buildPrisma({
      findUnique: jest.fn().mockResolvedValue({
        id: 'project-1',
        name: 'Digital Harbor',
        code: 'DH-001',
        customer: 'Acme',
        description: null,
        startDate: new Date('2026-01-01'),
        endDate: null,
        status: 'ACTIVE',
        _count: { resourceRequests: 4 },
      }),
    });
    const service = new ProjectsService(prisma as unknown as PrismaService);
    const result = await service.getProject('project-1');
    expect(result).toEqual(
      expect.objectContaining({
        id: 'project-1',
        customer: 'Acme',
        description: 'No description provided.',
        resourceRequestCount: 4,
      }),
    );
  });

  it('updates a project and validates the merged date range', async () => {
    const prisma = buildPrisma({
      findUnique: jest.fn().mockResolvedValue({
        id: 'project-1',
        name: 'Digital Harbor',
        code: 'DH-001',
        startDate: new Date('2026-06-01'),
        endDate: new Date('2026-12-31'),
        status: 'ACTIVE',
      }),
    });
    const service = new ProjectsService(prisma as unknown as PrismaService);

    const result = await service.updateProject('project-1', {
      startDate: new Date('2026-01-01'),
    });

    expect(prisma.project.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'project-1' },
        data: { startDate: new Date('2026-01-01') },
      }),
    );
    expect(result.status).toBe('ACTIVE');

    await expect(
      service.updateProject('project-1', {
        startDate: new Date('2027-01-01'),
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('throws NotFound when updating a missing project', async () => {
    const prisma = buildPrisma();
    const service = new ProjectsService(prisma as unknown as PrismaService);

    await expect(
      service.updateProject('missing', { name: 'Renamed' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.project.update).not.toHaveBeenCalled();
  });
});
