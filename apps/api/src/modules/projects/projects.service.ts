import { Injectable, NotFoundException } from '@nestjs/common';
import type { ProjectDto } from '@qaforge/shared';
import { PrismaService } from '../../config/prisma/prisma.service';

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async ensureDefaultUser() {
    let user = await this.prisma.user.findFirst({ where: { isActive: true } });
    if (!user) {
      user = await this.prisma.user.create({
        data: {
          email: 'dev@qaforge.local',
          passwordHash: 'dev-mode-no-password',
          firstName: 'Dev',
          lastName: 'User',
        },
      });
    }
    return user;
  }

  async create(name: string, description?: string): Promise<ProjectDto> {
    const user = await this.ensureDefaultUser();
    const project = await this.prisma.project.create({
      data: {
        name,
        description,
        ownerId: user.id,
        members: {
          create: { userId: user.id },
        },
      },
    });
    return this.toDto(project);
  }

  async findAll(): Promise<ProjectDto[]> {
    const projects = await this.prisma.project.findMany({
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
