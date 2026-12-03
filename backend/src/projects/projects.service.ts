import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProjectDto } from './create-project.dto';
import { UpdateProjectDto } from './update-project.dto';

const normalizeOptional = (value?: string | null): string | null => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
};

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async listProjects(status?: string) {
    const where = status?.trim()
      ? { status: { equals: status.trim(), mode: 'insensitive' as const } }
      : {};

    const [projects, total] = await this.prisma.$transaction([
      this.prisma.project.findMany({
        where,
        include: {
          _count: {
            select: { resourceRequests: true },
          },
        },
        orderBy: { name: 'asc' },
      }),
      this.prisma.project.count({ where }),
    ]);

    return {
      data: projects.map((project: any) => this.mapProject(project)),
      total,
    };
  }

  async createProject(dto: CreateProjectDto) {
    const name = dto.name.trim();
    if (!name) {
      throw new BadRequestException('Project name is required');
    }

    const code = normalizeOptional(dto.code);
    if (code) {
      await this.assertCodeAvailable(code);
    }
    this.assertValidDateRange(dto.startDate ?? null, dto.endDate ?? null);

    const project = await this.prisma.project.create({
      data: {
        name,
        code,
        customer: normalizeOptional(dto.customer),
        description: normalizeOptional(dto.description),
        startDate: dto.startDate ?? null,
        endDate: dto.endDate ?? null,
        status: dto.status ?? 'ACTIVE',
      },
      include: {
        _count: {
          select: { resourceRequests: true },
        },
      },
    });

    return this.mapProject(project);
  }

  async getProject(id: string) {
    const project = await this.prisma.project.findUnique({
      where: { id },
      include: {
        _count: {
          select: { resourceRequests: true },
        },
      },
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    return this.mapProject(project);
  }

  async updateProject(id: string, dto: UpdateProjectDto) {
    const existing = await this.prisma.project.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Project not found');
    }

    const data: Record<string, unknown> = {};

    if (dto.name !== undefined) {
      const name = dto.name.trim();
      if (!name) {
        throw new BadRequestException('Project name is required');
      }
      data.name = name;
    }

    if (dto.code !== undefined) {
      const code = normalizeOptional(dto.code);
      if (
        code &&
        code.toLowerCase() !== (existing.code ?? '').toLowerCase()
      ) {
        await this.assertCodeAvailable(code, id);
      }
      data.code = code;
    }

    if (dto.customer !== undefined) {
      data.customer = normalizeOptional(dto.customer);
    }
    if (dto.description !== undefined) {
      data.description = normalizeOptional(dto.description);
    }
    if (dto.startDate !== undefined) {
      data.startDate = dto.startDate;
    }
    if (dto.endDate !== undefined) {
      data.endDate = dto.endDate;
    }
    if (dto.status !== undefined) {
      data.status = dto.status;
    }

    const startDate = (
      data.startDate !== undefined ? data.startDate : existing.startDate
    ) as Date | null;
    const endDate = (
      data.endDate !== undefined ? data.endDate : existing.endDate
    ) as Date | null;
    this.assertValidDateRange(startDate, endDate);

    const project = await this.prisma.project.update({
      where: { id },
      data,
      include: {
        _count: {
          select: { resourceRequests: true },
        },
      },
    });

    return this.mapProject(project);
  }

  private async assertCodeAvailable(code: string, excludeId?: string) {
    const conflict = await this.prisma.project.findFirst({
      where: {
        code: { equals: code, mode: 'insensitive' },
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      select: { id: true },
    });

    if (conflict) {
      throw new ConflictException('A project with this code already exists');
    }
  }

  private assertValidDateRange(startDate: Date | null, endDate: Date | null) {
    if (startDate && endDate && endDate.getTime() < startDate.getTime()) {
      throw new BadRequestException(
        'Project end date must be on or after the start date',
      );
    }
  }

  private mapProject(project: any) {
    return {
      id: project.id,
      name: project.name,
      code: project.code || project.id,
      customer: project.customer || 'Internal',
      description: project.description || 'No description provided.',
      startDate: project.startDate,
      endDate: project.endDate,
      status: project.status,
      resourceRequestCount: project._count?.resourceRequests ?? 0,
    };
  }
}
