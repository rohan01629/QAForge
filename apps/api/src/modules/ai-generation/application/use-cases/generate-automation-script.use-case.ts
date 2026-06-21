import {
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { AiRequestType, Prisma } from '@prisma/client';
import type {
  AutomationScriptOutput,
  GenerateAutomationScriptInput,
} from '@qaforge/shared';
import type { AutomationToolId } from '@qaforge/shared';
import {
  getToolLabel,
  languageSlugToScriptLanguage,
  sleep,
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
import { generateWithGroqRetry } from '../../infrastructure/services/groq-retry.util';

const SCRIPT_MAX_TOKENS = 8192;

@Injectable()
export class GenerateAutomationScriptUseCase {
  private readonly logger = new Logger(GenerateAutomationScriptUseCase.name);

  constructor(
    private readonly projectsService: ProjectsService,
    private readonly repository: AiRequestRepository,
    private readonly promptBuilder: PromptBuilderService,
    private readonly responseParser: ResponseParserService,
    private readonly modelRouter: ModelRouterService,
    @Inject(AI_PROVIDER) private readonly aiProvider: IAiProvider,
  ) {}

  async initiate(projectId: string, input: GenerateAutomationScriptInput) {
    await this.projectsService.findOne(projectId);
    const user = await this.projectsService.ensureDefaultUser();

    const model = this.modelRouter.resolveModel(
      AiRequestType.AUTOMATION_SCRIPT_GENERATION,
      input.model,
    );

    const { prompt } = this.promptBuilder.buildAutomationScriptPrompt(input);

    const aiRequest = await this.repository.create({
      projectId,
      userId: user.id,
      type: AiRequestType.AUTOMATION_SCRIPT_GENERATION,
      model,
      prompt,
      inputPayload: input as object,
      selectedTool: input.tool,
      selectedLanguage: input.language,
    });

    return {
      aiRequestId: aiRequest.id,
      status: aiRequest.status,
      pollUrl: `/v1/ai/requests/${aiRequest.id}`,
    };
  }

  async process(aiRequestId: string, input: GenerateAutomationScriptInput) {
    const aiRequest = await this.repository.findById(aiRequestId);
    if (!aiRequest) {
      throw new NotFoundException(`AI request ${aiRequestId} not found`);
    }

    const start = Date.now();

    try {
      const { parsed, rawResponse, tokenCount } = await this.generateAllScripts(
        input,
        aiRequest.model,
      );

      const mainScriptPath =
        Object.keys(parsed.testFiles)[0] ??
        this.defaultScriptPath(input.tool, input.language, input.testCases[0]?.testCaseId);

      await this.repository.createGeneratedScript({
        projectId: aiRequest.projectId,
        aiRequestId,
        name: `${getToolLabel(input.tool as AutomationToolId)} — ${input.language} (${input.testCases.length} TCs)`,
        framework: input.tool,
        language: languageSlugToScriptLanguage(input.language),
        testFiles: parsed.testFiles,
        pageObjects: parsed.pageObjects
          ? (parsed.pageObjects as Prisma.InputJsonValue)
          : undefined,
        testData: parsed.testData
          ? ({ raw: parsed.testData } as Prisma.InputJsonValue)
          : undefined,
        configSnippet: parsed.setupCommands,
        scenarioSummary: parsed.scenarioSummary,
        dependencies: parsed.dependencies,
        folderStructure: parsed.folderStructure,
        runCommand: parsed.runCommand,
        notes: parsed.notes,
      });

      await this.repository.updateCompleted(aiRequestId, {
        rawResponse,
        parsedResponse: { ...parsed, mainScriptPath } as object,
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
    input: GenerateAutomationScriptInput,
    model: string,
  ): Promise<{
    parsed: AutomationScriptOutput & {
      testFiles: Record<string, string>;
      pageObjects?: Record<string, string>;
    };
    rawResponse: string;
    tokenCount: number;
  }> {
    const outputs: AutomationScriptOutput[] = [];
    const rawParts: string[] = [];
    let tokenCount = 0;

    this.logger.log(
      `Automation script: generating ${input.testCases.length} batch(es)`,
    );

    for (let i = 0; i < input.testCases.length; i++) {
      if (i > 0) await sleep(8000);

      const batchCases = [input.testCases[i]];
      const { system, prompt } = this.promptBuilder.buildAutomationScriptPrompt(
        { ...input, testCases: batchCases },
        { index: i + 1, total: input.testCases.length },
      );

      const parsed = await this.generateScript(system, prompt, model);
      outputs.push(parsed);
      rawParts.push(JSON.stringify(parsed));
      tokenCount += 0;
    }

    return {
      parsed: this.mergeOutputs(input, outputs),
      rawResponse: rawParts.join('\n\n--- BATCH ---\n\n'),
      tokenCount,
    };
  }

  private mergeOutputs(
    input: GenerateAutomationScriptInput,
    outputs: AutomationScriptOutput[],
  ) {
    const testFiles: Record<string, string> = {};
    const pageObjects: Record<string, string> = {};
    const testDataParts: string[] = [];

    outputs.forEach((output, i) => {
      const tc = input.testCases[i];
      const scriptPath =
        output.scriptPath ??
        this.defaultScriptPath(input.tool, input.language, tc?.testCaseId);
      testFiles[scriptPath] = output.script;

      if (output.pageObjectPath && output.pageObjectCode) {
        pageObjects[output.pageObjectPath] = output.pageObjectCode;
      }
      if (output.testData) testDataParts.push(output.testData);
    });

    const first = outputs[0];
    const last = outputs[outputs.length - 1];

    return {
      scenarioSummary:
        first.scenarioSummary ??
        `Automation suite for ${input.testCases.length} test case(s)`,
      dependencies: first.dependencies,
      folderStructure: first.folderStructure,
      script: Object.values(testFiles)[0] ?? '',
      testFiles,
      pageObjects: Object.keys(pageObjects).length ? pageObjects : undefined,
      testData: testDataParts.length ? testDataParts.join('\n\n') : undefined,
      setupCommands: first.setupCommands,
      runCommand: last.runCommand,
      notes: outputs.map((o) => o.notes).filter(Boolean).join('\n\n'),
    };
  }

  private async generateScript(
    system: string,
    prompt: string,
    model: string,
  ): Promise<AutomationScriptOutput> {
    try {
      const result = await generateWithGroqRetry(
        this.aiProvider,
        {
          model,
          system,
          prompt,
          maxTokens: SCRIPT_MAX_TOKENS,
          jsonMode: false,
        },
        (msg) => this.logger.warn(msg),
      );
      return this.responseParser.parseAutomationScript(result.response);
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      if (message.includes('json_validate_failed')) {
        const salvaged = this.responseParser.salvageGroqAutomationScript(message);
        if (salvaged) return salvaged;
      }

      const fallbackModel = this.modelRouter.fallbackModel(
        AiRequestType.AUTOMATION_SCRIPT_GENERATION,
      );
      this.logger.warn(`Retrying automation script gen with: ${fallbackModel}`);
      const result = await generateWithGroqRetry(
        this.aiProvider,
        {
          model: fallbackModel,
          system,
          prompt,
          maxTokens: SCRIPT_MAX_TOKENS,
          jsonMode: false,
        },
        (msg) => this.logger.warn(msg),
      );
      return this.responseParser.parseAutomationScript(result.response);
    }
  }

  private defaultScriptPath(
    tool: string,
    language: string,
    testCaseId?: string,
  ): string {
    const ext: Record<string, string> = {
      typescript: 'ts',
      javascript: 'js',
      python: 'py',
      java: 'java',
      csharp: 'cs',
      ruby: 'rb',
      php: 'php',
    };
    const suffix = ext[language] ?? 'txt';
    const dir = tool === 'playwright' ? 'tests' : 'src/test';
    const slug = (testCaseId ?? 'automation-test').toLowerCase().replace(/[^a-z0-9-]/g, '-');
    return `${dir}/${slug}.${suffix}`;
  }

  processInBackground(
    aiRequestId: string,
    input: GenerateAutomationScriptInput,
  ) {
    setImmediate(() => {
      this.process(aiRequestId, input).catch((err) => {
        this.logger.error(`Background automation script generation failed: ${err}`);
      });
    });
  }
}
