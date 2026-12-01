import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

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
      data: projects.map((project: any) => ({
        id: project.id,
        name: project.name,
        code: project.code || project.id,
        customer: project.customer || 'Internal',
        description: project.description || 'No description provided.',
        startDate: project.startDate,
        endDate: project.endDate,
        status: project.status,
        resourceRequestCount: project._count.resourceRequests,
      })),
      total,
    };
  }
}
