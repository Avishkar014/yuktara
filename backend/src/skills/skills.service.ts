import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SkillsService {
  constructor(private readonly prisma: PrismaService) {}

  async listSkills(category?: string) {
    const where = category?.trim()
      ? { category: { equals: category.trim(), mode: 'insensitive' as const } }
      : {};

    const [skills, total] = await this.prisma.$transaction([
      this.prisma.skill.findMany({
        where,
        include: {
          _count: {
            select: { employeeSkills: true },
          },
        },
        orderBy: { name: 'asc' },
      }),
      this.prisma.skill.count({ where }),
    ]);

    return {
      data: skills.map((skill: any) => ({
        id: skill.id,
        name: skill.name,
        description: skill.description,
        category: skill.category,
        levelScale: skill.levelScale,
        employeeCount: skill._count.employeeSkills,
      })),
      total,
    };
  }
}
