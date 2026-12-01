jest.mock('@nestjs/common', () => ({
  Injectable: () => (target: any) => target,
}));

jest.mock('../prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

import { SkillsService } from './skills.service';
import { PrismaService } from '../prisma/prisma.service';

describe('SkillsService', () => {
  it('returns database-backed skills with employee counts', async () => {
    const prisma = {
      skill: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'skill-1',
            name: 'Node.js',
            description: 'Server-side JavaScript',
            category: 'Technical',
            levelScale: '1-5',
            _count: { employeeSkills: 2 },
          },
        ]),
        count: jest.fn().mockResolvedValue(1),
      },
      $transaction: jest.fn((operations) => Promise.all(operations)),
    };
    const service = new SkillsService(prisma as unknown as PrismaService);

    const result = await service.listSkills();

    expect(result.data).toEqual([
      expect.objectContaining({
        id: 'skill-1',
        employeeCount: 2,
      }),
    ]);
    expect(result.total).toBe(1);
  });
});
