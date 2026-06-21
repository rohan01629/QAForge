import { Injectable, NotFoundException } from '@nestjs/common';
import type {
  AiRequestDetailDto,
  AiRequestSummaryDto,
  GeneratedScriptDto,
  PaginatedResponse,
  TestCaseDto,
} from '@qaforge/shared';
import { parseLegacyTestCaseSteps } from '@qaforge/shared';
import { AiRequestType, GeneratedScript, TestCase } from '@prisma/client';
import { AiRequestRepository } from '../../infrastructure/repositories/ai-request.repository';
import { ProjectsService } from '../../../projects/projects.service';

@Injectable()
export class GetAiRequestUseCase {
  constructor(
    private readonly repository: AiRequestRepository,
    private readonly projectsService: ProjectsService,
  ) {}

  async execute(id: string): Promise<AiRequestDetailDto> {
    const request = await this.repository.findById(id);
    if (!request) {
      throw new NotFoundException(`AI request ${id} not found`);
    }

    return this.toDetailDto(request);
  }

  private toDetailDto(request: NonNullable<Awaited<ReturnType<AiRequestRepository['findById']>>>): AiRequestDetailDto {
    const script = request.generatedScripts[0];
    return {
      id: request.id,
      projectId: request.projectId,
      type: request.type as AiRequestDetailDto['type'],
      status: request.status as AiRequestDetailDto['status'],
      model: request.model,
      createdAt: request.createdAt.toISOString(),
      completedAt: request.completedAt?.toISOString() ?? null,
      latencyMs: request.latencyMs,
      errorMessage: request.errorMessage,
      testCaseCount: request.testCases.length,
      scriptCount: request.generatedScripts.length,
      inputPayload: request.inputPayload as Record<string, unknown>,
      testCases: request.testCases.map((tc) => this.toTestCaseDto(tc)),
      generatedScript: script ? this.toScriptDto(script) : null,
    };
  }

  private toTestCaseDto(tc: TestCase): TestCaseDto {
    return {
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
    };
  }

  private toScriptDto(script: GeneratedScript): GeneratedScriptDto {
    return {
      id: script.id,
      projectId: script.projectId,
      aiRequestId: script.aiRequestId,
      name: script.name,
      language: script.language as GeneratedScriptDto['language'],
      framework: script.framework,
      pageObjects: script.pageObjects as Record<string, string> | null,
      testFiles: script.testFiles as Record<string, string>,
      testData: script.testData as Record<string, unknown> | null,
      configSnippet: script.configSnippet,
      scenarioSummary: script.scenarioSummary,
      dependencies: script.dependencies,
      folderStructure: script.folderStructure,
      runCommand: script.runCommand,
      notes: script.notes,
      version: script.version,
      createdAt: script.createdAt.toISOString(),
    };
  }
}

@Injectable()
export class ListAiHistoryUseCase {
  constructor(
    private readonly repository: AiRequestRepository,
    private readonly projectsService: ProjectsService,
  ) {}

  async execute(
    projectId: string,
    type?: AiRequestType,
    page = 1,
    limit = 20,
  ): Promise<PaginatedResponse<AiRequestSummaryDto>> {
    await this.projectsService.findOne(projectId);
    const [items, total] = await this.repository.findHistory(
      projectId,
      type,
      page,
      limit,
    );

    return {
      data: items.map((item): AiRequestSummaryDto => ({
        id: item.id,
        projectId: item.projectId,
        type: item.type as AiRequestSummaryDto['type'],
        status: item.status as AiRequestSummaryDto['status'],
        model: item.model,
        createdAt: item.createdAt.toISOString(),
        completedAt: item.completedAt?.toISOString() ?? null,
        latencyMs: item.latencyMs,
        errorMessage: item.errorMessage,
        testCaseCount: item._count.testCases,
        scriptCount: item._count.generatedScripts,
      })),
      meta: { page, limit, total },
    };
  }
}
