import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { AiRequestType, Prisma, TestCase } from '@prisma/client';
import type { GeneratePlaywrightInput, PlaywrightAiOutput } from '@qaforge/shared';
import { parseLegacyTestCaseSteps, sleep } from '@qaforge/shared';
import { PrismaService } from '../../../../config/prisma/prisma.service';
import { ProjectsService } from '../../../projects/projects.service';
import {
  AI_PROVIDER,
  IAiProvider,
} from '../../domain/ports/ai-provider.port';
import { AiRequestRepository } from '../../infrastructure/repositories/ai-request.repository';
import { ModelRouterService } from '../../infrastructure/services/model-router.service';
import { PromptBuilderService } from '../../infrastructure/services/prompt-builder.service';
import { ResponseParserService } from '../../infrastructure/services/response-parser.service';
import { generateWithGroqRetry } from '../../infrastructure/services/groq-retry.util';

const PLAYWRIGHT_MAX_TOKENS = 4096;

type MappedTestCase = {
  externalId: string;
  title: string;
  steps: Array<{ action: string; expected: string }>;
  precondition: string | null;
};

@Injectable()
export class GeneratePlaywrightUseCase {
  private readonly logger = new Logger(GeneratePlaywrightUseCase.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly projectsService: ProjectsService,
    private readonly repository: AiRequestRepository,
    private readonly promptBuilder: PromptBuilderService,
    private readonly responseParser: ResponseParserService,
    private readonly modelRouter: ModelRouterService,
    @Inject(AI_PROVIDER) private readonly aiProvider: IAiProvider,
  ) {}

  async initiate(projectId: string, input: GeneratePlaywrightInput) {
    await this.projectsService.findOne(projectId);
    const user = await this.projectsService.ensureDefaultUser();

    const testCases = await this.prisma.testCase.findMany({
      where: { id: { in: input.testCaseIds }, projectId },
    });

    if (testCases.length !== input.testCaseIds.length) {
      throw new BadRequestException('One or more test case IDs are invalid');
    }

    const model = this.modelRouter.resolveModel(
      AiRequestType.PLAYWRIGHT_GENERATION,
      input.model,
    );

    const mapped = this.mapTestCases(
      this.orderTestCases(testCases, input.testCaseIds),
    );
    const { prompt } = this.promptBuilder.buildPlaywrightPrompt(input, mapped);

    const aiRequest = await this.repository.create({
      projectId,
      userId: user.id,
      type: AiRequestType.PLAYWRIGHT_GENERATION,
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

  async process(aiRequestId: string, input: GeneratePlaywrightInput) {
    const aiRequest = await this.repository.findById(aiRequestId);
    if (!aiRequest) {
      throw new NotFoundException(`AI request ${aiRequestId} not found`);
    }

    const testCases = await this.prisma.testCase.findMany({
      where: { id: { in: input.testCaseIds }, projectId: aiRequest.projectId },
    });

    const mapped = this.mapTestCases(
      this.orderTestCases(testCases, input.testCaseIds),
    );
    const start = Date.now();

    try {
      const { parsed, rawResponse, tokenCount } = await this.generateAllScripts(
        input,
        mapped,
        aiRequest.model,
      );

      await this.repository.createGeneratedScript({
        projectId: aiRequest.projectId,
        aiRequestId,
        name: input.name ?? parsed.name,
        pageObjects: parsed.pageObjects ?? undefined,
        testFiles: parsed.testFiles,
        testData: (parsed.testData ?? undefined) as Prisma.InputJsonValue | undefined,
        configSnippet: parsed.configSnippet,
      });

      await this.repository.updateCompleted(aiRequestId, {
        rawResponse,
        parsedResponse: parsed as object,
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

  private async generateAllScripts(
    input: GeneratePlaywrightInput,
    mapped: MappedTestCase[],
    model: string,
  ): Promise<{
    parsed: PlaywrightAiOutput;
    rawResponse: string;
    tokenCount: number;
  }> {
    const outputs: PlaywrightAiOutput[] = [];
    const rawParts: string[] = [];
    let tokenCount = 0;

    this.logger.log(
      `Playwright: generating ${mapped.length} batch(es) for Groq token limits`,
    );

    for (let i = 0; i < mapped.length; i++) {
      if (i > 0) {
        await sleep(8000);
      }

      const batchCases = [mapped[i]];
      const { system, prompt } = this.promptBuilder.buildPlaywrightPrompt(
        input,
        batchCases,
        { index: i + 1, total: mapped.length },
      );

      let result = await this.callWithRateLimitRetry({
        model,
        system,
        prompt,
        maxTokens: PLAYWRIGHT_MAX_TOKENS,
        jsonMode: false,
      });

      let parsed: PlaywrightAiOutput;
      try {
        parsed = this.responseParser.parsePlaywright(result.response);
      } catch (parseError) {
        const fallbackModel = this.modelRouter.fallbackModel(
          AiRequestType.PLAYWRIGHT_GENERATION,
        );
        this.logger.warn(`Playwright parse failed — retrying with: ${fallbackModel}`);
        try {
          result = await this.callWithRateLimitRetry({
            model: fallbackModel,
            system,
            prompt,
            maxTokens: PLAYWRIGHT_MAX_TOKENS,
            jsonMode: false,
          });
          parsed = this.responseParser.parsePlaywright(result.response);
        } catch (retryError) {
          const message =
            retryError instanceof Error ? retryError.message : String(retryError);
          const salvaged = this.responseParser.salvageGroqPlaywright(message);
          if (salvaged) {
            this.logger.warn('Recovered Playwright output from Groq failed_generation');
            parsed = salvaged;
          } else {
            throw parseError;
          }
        }
      }

      outputs.push(parsed);
      rawParts.push(result.response);
      tokenCount += result.evalCount ?? 0;
    }

    return {
      parsed: this.mergePlaywrightOutputs(outputs),
      rawResponse: rawParts.join('\n\n--- BATCH ---\n\n'),
      tokenCount,
    };
  }

  private mergePlaywrightOutputs(
    outputs: PlaywrightAiOutput[],
  ): PlaywrightAiOutput {
    const testFiles: Record<string, string> = {};
    const pageObjects: Record<string, string> = {};
    const testData: Record<string, unknown> = {};

    for (const output of outputs) {
      Object.assign(testFiles, output.testFiles);
      if (output.pageObjects) Object.assign(pageObjects, output.pageObjects);
      if (output.testData) Object.assign(testData, output.testData);
    }

    return {
      name:
        outputs.length === 1
          ? outputs[0].name
          : `QAForge Playwright Suite (${outputs.length} tests)`,
      testFiles,
      pageObjects: Object.keys(pageObjects).length ? pageObjects : undefined,
      testData: Object.keys(testData).length ? testData : undefined,
      configSnippet: outputs.find((o) => o.configSnippet)?.configSnippet,
    };
  }

  private async callWithRateLimitRetry(options: {
    model: string;
    system: string;
    prompt: string;
    maxTokens: number;
    jsonMode?: boolean;
  }) {
    try {
      return await this.aiProvider.generate(options);
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      if (message.includes('json_validate_failed')) {
        const salvaged = this.responseParser.salvageGroqPlaywright(message);
        if (salvaged) {
          this.logger.warn('Recovered Playwright output from Groq failed_generation');
          return {
            response: JSON.stringify(salvaged),
            evalCount: 0,
            totalDurationMs: 0,
          };
        }
        this.logger.warn('Groq JSON validation failed — retrying without json mode');
        return await this.aiProvider.generate({ ...options, jsonMode: false });
      }
      if (message.includes('rate_limit') || message.includes('413') || message.includes('429')) {
        return generateWithGroqRetry(
          this.aiProvider,
          options,
          (msg) => this.logger.warn(msg),
        );
      }
      throw error;
    }
  }

  private orderTestCases(testCases: TestCase[], ids: string[]): TestCase[] {
    const byId = new Map(testCases.map((tc) => [tc.id, tc]));
    return ids
      .map((id) => byId.get(id))
      .filter((tc): tc is TestCase => tc != null);
  }

  private mapTestCases(testCases: TestCase[]): MappedTestCase[] {
    return testCases.map((tc) => ({
      externalId: tc.externalId,
      title: tc.title,
      steps: parseLegacyTestCaseSteps(tc.steps, tc.expectedResult),
      precondition: tc.precondition,
    }));
  }

  processInBackground(aiRequestId: string, input: GeneratePlaywrightInput) {
    setImmediate(() => {
      this.process(aiRequestId, input).catch((err) => {
        this.logger.error(`Background Playwright generation failed: ${err}`);
      });
    });
  }
}
