jest.mock('@nestjs/common', () => ({
  Injectable: () => (target: any) => target,
}));

jest.mock('../prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

import { ProjectsService } from './projects.service';
import { PrismaService } from '../prisma/prisma.service';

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
});
