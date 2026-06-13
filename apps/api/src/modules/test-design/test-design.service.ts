import { Injectable } from '@nestjs/common';
import type { TestCaseDto } from '@qaforge/shared';
import { parseLegacyTestCaseSteps } from '@qaforge/shared';
import { PrismaService } from '../../config/prisma/prisma.service';
import { ProjectsService } from '../projects/projects.service';

@Injectable()
export class TestDesignService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectsService: ProjectsService,
  ) {}

  async findByProject(projectId: string): Promise<TestCaseDto[]> {
    await this.projectsService.findOne(projectId);
    const cases = await this.prisma.testCase.findMany({
      where: { projectId, isArchived: false },
      orderBy: { externalId: 'asc' },
    });

    return cases.map((tc) => ({
      id: tc.id,
      projectId: tc.projectId,
      aiRequestId: tc.aiRequestId,
      externalId: tc.externalId,
      title: tc.title,
      type: tc.type as TestCaseDto['type'],
      precondition: tc.precondition,
      steps: parseLegacyTestCaseSteps(tc.steps, tc.expectedResult),
      expectedResult: tc.expectedResult,
      priority: tc.priority as TestCaseDto['priority'],
      tags: tc.tags,
      createdAt: tc.createdAt.toISOString(),
    }));
  }
}
