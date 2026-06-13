import {
  Injectable,
  Logger,
  NotFoundException,
  Inject,
} from '@nestjs/common';
import { AiRequestType } from '@prisma/client';
import type { GenerateTestCasesInput, GeneratedTestCase } from '@qaforge/shared';
import {
  GenerationCountMode,
  sleep,
  TestCaseCoverageDepth,
  TestCaseType,
} from '@qaforge/shared';
import { ProjectsService } from '../../../projects/projects.service';
import {
  AI_PROVIDER,
  IAiProvider,
} from '../../domain/ports/ai-provider.port';
import { AiRequestRepository } from '../../infrastructure/repositories/ai-request.repository';
import { ModelRouterService } from '../../infrastructure/services/model-router.service';
import { PromptBuilderService } from '../../infrastructure/services/prompt-builder.service';
import { ResponseParserService } from '../../infrastructure/services/response-parser.service';

const TYPE_BATCH_SIZE = 2;
const CASES_PER_BATCH = 10;
const BATCH_MAX_TOKENS = 4096;
const STANDARD_MAX_TOKENS = 8192;

type BatchPlan = {
  types: TestCaseType[];
  targetCount?: number;
  index: number;
  total: number;
};

@Injectable()
export class GenerateTestCasesUseCase {
  private readonly logger = new Logger(GenerateTestCasesUseCase.name);

  constructor(
    private readonly projectsService: ProjectsService,
    private readonly repository: AiRequestRepository,
    private readonly promptBuilder: PromptBuilderService,
    private readonly responseParser: ResponseParserService,
    private readonly modelRouter: ModelRouterService,
    @Inject(AI_PROVIDER) private readonly aiProvider: IAiProvider,
  ) {}

  async initiate(projectId: string, input: GenerateTestCasesInput) {
    await this.projectsService.findOne(projectId);
    const user = await this.projectsService.ensureDefaultUser();
    const model = this.modelRouter.resolveModel(
      AiRequestType.TEST_CASE_GENERATION,
      input.model,
    );
    const { prompt } = this.promptBuilder.buildTestCasePrompt(input);

    const aiRequest = await this.repository.create({
      projectId,
      userId: user.id,
      type: AiRequestType.TEST_CASE_GENERATION,
      model,
      prompt,
      inputPayload: input as object,
    });

    return {
      aiRequestId: aiRequest.id,
      status: aiRequest.status,
      pollUrl: `/v1/ai/requests/${aiRequest.id}`,
    };
  }

  async process(aiRequestId: string, input: GenerateTestCasesInput) {
    const aiRequest = await this.repository.findById(aiRequestId);
    if (!aiRequest) {
      throw new NotFoundException(`AI request ${aiRequestId} not found`);
    }

    const start = Date.now();

    try {
      const { testCases, rawResponse, tokenCount } =
        await this.generateAllTestCases(input, aiRequest.model);

      await this.repository.createTestCases(
        aiRequest.projectId,
        aiRequestId,
        testCases,
      );

      await this.repository.updateCompleted(aiRequestId, {
        rawResponse,
        parsedResponse: { testCases } as object,
        tokenCount,
        latencyMs: Date.now() - start,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unknown AI generation error';
      await this.repository.updateFailed(aiRequestId, message);
      throw error;
    }
  }

  private async generateAllTestCases(
    input: GenerateTestCasesInput,
    model: string,
  ): Promise<{
    testCases: GeneratedTestCase[];
    rawResponse: string;
    tokenCount: number;
  }> {
    const types = input.includeTypes ?? [];
    const plans = this.buildBatchPlans(input, types);

    if (plans.length <= 1) {
      const plan = plans[0];
      return this.generateSingleBatch(input, model, plan.types, plan);
    }

    const allCases: GeneratedTestCase[] = [];
    const rawParts: string[] = [];
    let tokenCount = 0;

    this.logger.log(`Generating ${plans.length} batches (${input.countMode})`);

    for (let i = 0; i < plans.length; i++) {
      if (i > 0) {
        await sleep(4000);
      }

      const result = await this.generateSingleBatch(
        input,
        model,
        plans[i].types,
        plans[i],
      );

      allCases.push(...result.testCases);
      rawParts.push(result.rawResponse);
      tokenCount += result.tokenCount;
    }

    return {
      testCases: allCases,
      rawResponse: rawParts.join('\n\n--- BATCH ---\n\n'),
      tokenCount,
    };
  }

  private buildBatchPlans(
    input: GenerateTestCasesInput,
    types: TestCaseType[],
  ): BatchPlan[] {
    if (
      input.countMode === GenerationCountMode.CUSTOM &&
      input.targetCount != null
    ) {
      return this.planCustomCountBatches(input.targetCount, types);
    }

    const useTypeBatches =
      input.coverageDepth === TestCaseCoverageDepth.COMPREHENSIVE &&
      types.length > TYPE_BATCH_SIZE;

    if (useTypeBatches) {
      const chunks = this.chunkTypes(types, TYPE_BATCH_SIZE);
      return chunks.map((chunk, i) => ({
        types: chunk,
        index: i + 1,
        total: chunks.length,
      }));
    }

    return [{ types, index: 1, total: 1 }];
  }

  private planCustomCountBatches(
    targetCount: number,
    types: TestCaseType[],
  ): BatchPlan[] {
    const totalBatches = Math.ceil(targetCount / CASES_PER_BATCH);
    const plans: BatchPlan[] = [];
    let remaining = targetCount;

    for (let i = 0; i < totalBatches; i++) {
      const count = Math.min(CASES_PER_BATCH, remaining);
      const typeStart = (i * TYPE_BATCH_SIZE) % types.length;
      const batchTypes = types.slice(typeStart, typeStart + TYPE_BATCH_SIZE);
      plans.push({
        types: batchTypes.length > 0 ? batchTypes : types,
        targetCount: count,
        index: i + 1,
        total: totalBatches,
      });
      remaining -= count;
    }

    return plans;
  }

  private async generateSingleBatch(
    input: GenerateTestCasesInput,
    model: string,
    types: TestCaseType[],
    batch: BatchPlan,
  ): Promise<{
    testCases: GeneratedTestCase[];
    rawResponse: string;
    tokenCount: number;
  }> {
    const { system, prompt } =
      batch.total > 1 || batch.targetCount != null
        ? this.promptBuilder.buildTestCasePrompt(input, {
            index: batch.index,
            total: batch.total,
            types,
            targetCount: batch.targetCount,
          })
        : this.promptBuilder.buildTestCasePrompt({ ...input, includeTypes: types });

    const maxTokens =
      batch.total > 1 || batch.targetCount != null
        ? BATCH_MAX_TOKENS
        : STANDARD_MAX_TOKENS;

    let result = await this.callWithRateLimitRetry({
      model,
      system,
      prompt,
      maxTokens,
    });

    let parsed;
    try {
      parsed = this.responseParser.parseTestCases(result.response);
    } catch {
      const fallbackModel = this.modelRouter.fallbackModel(
        AiRequestType.TEST_CASE_GENERATION,
      );
      this.logger.warn(`Retrying with fallback model: ${fallbackModel}`);
      result = await this.callWithRateLimitRetry({
        model: fallbackModel,
        system,
        prompt,
        maxTokens,
      });
      parsed = this.responseParser.parseTestCases(result.response);
    }

    return {
      testCases: parsed.testCases,
      rawResponse: result.response,
      tokenCount: result.evalCount ?? 0,
    };
  }

  private async callWithRateLimitRetry(options: {
    model: string;
    system: string;
    prompt: string;
    maxTokens: number;
  }) {
    try {
      return await this.aiProvider.generate(options);
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      if (message.includes('rate_limit') || message.includes('413')) {
        this.logger.warn('Groq token limit hit — waiting 10s and retrying');
        await sleep(10_000);
        return await this.aiProvider.generate({
          ...options,
          maxTokens: Math.floor(options.maxTokens * 0.75),
        });
      }
      throw error;
    }
  }

  private chunkTypes(types: TestCaseType[], size: number): TestCaseType[][] {
    const chunks: TestCaseType[][] = [];
    for (let i = 0; i < types.length; i += size) {
      chunks.push(types.slice(i, i + size));
    }
    return chunks;
  }

  processInBackground(aiRequestId: string, input: GenerateTestCasesInput) {
    setImmediate(() => {
      this.process(aiRequestId, input).catch((err) => {
        this.logger.error(`Background test case generation failed: ${err}`);
      });
    });
  }
}
