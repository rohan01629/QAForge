import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { ProjectDto } from '@qaforge/shared';
import { PrismaService } from '../../config/prisma/prisma.service';

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    userId: string,
    name: string,
    description?: string,
  ): Promise<ProjectDto> {
    const project = await this.prisma.project.create({
      data: {
        name,
        description,
        ownerId: userId,
        members: {
          create: { userId },
        },
      },
    });
    return this.toDto(project);
  }

  async findAllForUser(userId: string): Promise<ProjectDto[]> {
    const projects = await this.prisma.project.findMany({
      where: {
        OR: [{ ownerId: userId }, { members: { some: { userId } } }],
      },
      orderBy: { createdAt: 'desc' },
    });
    return projects.map((p) => this.toDto(p));
  }

  async findOne(id: string): Promise<ProjectDto> {
    const project = await this.prisma.project.findUnique({ where: { id } });
    if (!project) {
      throw new NotFoundException(`Project ${id} not found`);
    }
    return this.toDto(project);
  }

  async assertUserAccess(projectId: string, userId: string): Promise<ProjectDto> {
    const project = await this.prisma.project.findFirst({
      where: {
        id: projectId,
        OR: [{ ownerId: userId }, { members: { some: { userId } } }],
      },
    });
    if (!project) {
      const exists = await this.prisma.project.findUnique({
        where: { id: projectId },
        select: { id: true },
      });
      if (!exists) {
        throw new NotFoundException(`Project ${projectId} not found`);
      }
      throw new ForbiddenException('You do not have access to this project');
    }
    return this.toDto(project);
  }

  private toDto(project: {
    id: string;
    name: string;
    description: string | null;
    ownerId: string;
    createdAt: Date;
    updatedAt: Date;
  }): ProjectDto {
    return {
      id: project.id,
      name: project.name,
      description: project.description,
      ownerId: project.ownerId,
      createdAt: project.createdAt.toISOString(),
      updatedAt: project.updatedAt.toISOString(),
    };
  }
}
