import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSkillDto } from './dto/create-skill.dto';
import { UpdateSkillDto } from './dto/update-skill.dto';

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

  async createSkill(dto: CreateSkillDto) {
    const name = dto.name.trim();
    const existing = await this.prisma.skill.findFirst({
      where: { name: { equals: name, mode: 'insensitive' } },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException('A skill with this name already exists');
    }

    const skill = await this.prisma.skill.create({
      data: {
        name,
        description: dto.description?.trim() || null,
        category: dto.category?.trim() || 'Technical',
        levelScale: dto.levelScale?.trim() || '1-5',
      },
    });

    return { ...skill, employeeCount: 0 };
  }

  async updateSkill(id: string, dto: UpdateSkillDto) {
    const existing = await this.prisma.skill.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Skill not found');
    }

    const name = dto.name?.trim();
    if (name && name.toLowerCase() !== existing.name.toLowerCase()) {
      const duplicate = await this.prisma.skill.findFirst({
        where: {
          id: { not: id },
          name: { equals: name, mode: 'insensitive' },
        },
        select: { id: true },
      });
      if (duplicate) {
        throw new ConflictException('A skill with this name already exists');
      }
    }

    const skill = await this.prisma.skill.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(dto.description !== undefined && {
          description: dto.description.trim() || null,
        }),
        ...(dto.category !== undefined && {
          category: dto.category.trim(),
        }),
        ...(dto.levelScale !== undefined && {
          levelScale: dto.levelScale.trim(),
        }),
      },
      include: { _count: { select: { employeeSkills: true } } },
    });

    return {
      id: skill.id,
      name: skill.name,
      description: skill.description,
      category: skill.category,
      levelScale: skill.levelScale,
      employeeCount: skill._count.employeeSkills,
    };
  }
}
