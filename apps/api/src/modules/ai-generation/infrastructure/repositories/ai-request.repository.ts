import { Injectable } from '@nestjs/common';
import {
  AiRequest,
  AiRequestStatus,
  AiRequestType,
  GeneratedScript,
  Prisma,
  TestCase,
} from '@prisma/client';
import { PrismaService } from '../../../../config/prisma/prisma.service';
import { formatExpectedResult } from '@qaforge/shared';
import type { TestCaseStep } from '@qaforge/shared';

@Injectable()
export class AiRequestRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(data: {
    projectId: string;
    userId: string;
    type: AiRequestType;
    model: string;
    prompt: string;
    inputPayload: Prisma.InputJsonValue;
    selectedTool?: string;
    selectedLanguage?: string;
  }): Promise<AiRequest> {
    return this.prisma.aiRequest.create({
      data: {
        ...data,
        status: AiRequestStatus.PROCESSING,
      },
    });
  }

  updateCompleted(
    id: string,
    data: {
      rawResponse: string;
      parsedResponse: Prisma.InputJsonValue;
      tokenCount?: number;
      latencyMs: number;
    },
  ) {
    return this.prisma.aiRequest.update({
      where: { id },
      data: {
        ...data,
        status: AiRequestStatus.COMPLETED,
        completedAt: new Date(),
      },
    });
  }

  updateFailed(id: string, errorMessage: string) {
    return this.prisma.aiRequest.update({
      where: { id },
      data: {
        status: AiRequestStatus.FAILED,
        errorMessage,
        completedAt: new Date(),
      },
    });
  }

  findById(id: string) {
    return this.prisma.aiRequest.findUnique({
      where: { id },
      include: {
        testCases: { orderBy: { externalId: 'asc' } },
        generatedScripts: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });
  }

  findHistory(
    projectId: string,
    type?: AiRequestType,
    page = 1,
    limit = 20,
  ) {
    const where = {
      projectId,
      ...(type ? { type } : {}),
    };

    return this.prisma.$transaction([
      this.prisma.aiRequest.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          _count: { select: { testCases: true, generatedScripts: true } },
        },
      }),
      this.prisma.aiRequest.count({ where }),
    ]);
  }

  async createTestCases(
    projectId: string,
    aiRequestId: string,
    testCases: Array<{
      externalId: string;
      title: string;
      type: TestCase['type'];
      precondition?: string | null;
      steps: TestCaseStep[];
      priority: TestCase['priority'];
      tags?: string[];
    }>,
  ) {
    const existing = await this.prisma.testCase.findMany({
      where: { projectId },
      select: { externalId: true },
    });

    const usedNumbers = new Set<number>();
    for (const row of existing) {
      const match = row.externalId.match(/^TC-(\d+)$/i);
      if (match) usedNumbers.add(parseInt(match[1], 10));
    }

    let cursor = 1;
    const nextExternalId = (): string => {
      while (usedNumbers.has(cursor)) cursor++;
      const id = `TC-${String(cursor).padStart(3, '0')}`;
      usedNumbers.add(cursor);
      cursor++;
      return id;
    };

    return this.prisma.testCase.createMany({
      data: testCases.map((tc) => ({
        projectId,
        aiRequestId,
        externalId: nextExternalId(),
        title: tc.title,
        type: tc.type,
        precondition: tc.precondition ?? null,
        steps: tc.steps,
        expectedResult: formatExpectedResult(tc.steps),
        priority: tc.priority,
        tags: tc.tags ?? [],
      })),
    });
  }

  createGeneratedScript(data: {
    projectId: string;
    aiRequestId: string;
    name: string;
    framework?: string;
    language?: GeneratedScript['language'];
    pageObjects?: Prisma.InputJsonValue;
    testFiles: Prisma.InputJsonValue;
    testData?: Prisma.InputJsonValue;
    configSnippet?: string;
    scenarioSummary?: string;
    dependencies?: string;
    folderStructure?: string;
    runCommand?: string;
    notes?: string;
  }): Promise<GeneratedScript> {
    return this.prisma.generatedScript.create({ data });
  }
}
