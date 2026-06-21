import { Injectable } from '@nestjs/common';
import type { GenerateAutomationScriptInput, GeneratePlaywrightInput, GenerateTestCasesInput } from '@qaforge/shared';
import {
  buildAutomationScriptUserPrompt,
  buildAutomationScriptSystemPrompt,
  buildPlaywrightUserPrompt,
  buildTestCaseUserPrompt,
  PLAYWRIGHT_SYSTEM_PROMPT,
  TEST_CASE_SYSTEM_PROMPT,
} from '@qaforge/shared';
import { TestCaseCoverageDepth } from '@qaforge/shared';
import type { AutomationToolId } from '@qaforge/shared';

@Injectable()
export class PromptBuilderService {
  buildTestCasePrompt(
    input: GenerateTestCasesInput,
    batch?: {
      index: number;
      total: number;
      types: string[];
      targetCount?: number;
    },
  ): {
    system: string;
    prompt: string;
  } {
    return {
      system: TEST_CASE_SYSTEM_PROMPT,
      prompt: buildTestCaseUserPrompt({
        userStory: input.userStory,
        acceptanceCriteria: input.acceptanceCriteria,
        businessRequirements: input.businessRequirements,
        includeTypes: batch?.types ?? input.includeTypes ?? [],
        coverageDepth: input.coverageDepth ?? TestCaseCoverageDepth.COMPREHENSIVE,
        batch: batch
          ? {
              index: batch.index,
              total: batch.total,
              targetCount: batch.targetCount,
            }
          : undefined,
        targetCount: input.targetCount,
      }),
    };
  }

  buildPlaywrightPrompt(
    input: GeneratePlaywrightInput,
    testCases: Array<{
      externalId: string;
      title: string;
      steps: Array<{ action: string; expected: string }>;
      precondition?: string | null;
    }>,
    batch?: { index: number; total: number },
  ): { system: string; prompt: string } {
    const options = input.options ?? {
      usePageObjectModel: true,
      includeTestData: true,
      browser: 'chromium' as const,
    };

    return {
      system: PLAYWRIGHT_SYSTEM_PROMPT,
      prompt: buildPlaywrightUserPrompt({
        baseUrl: input.baseUrl,
        testCases,
        options,
        batch,
      }),
    };
  }

  buildAutomationScriptPrompt(
    input: GenerateAutomationScriptInput,
    batch?: { index: number; total: number },
  ): { system: string; prompt: string } {
    const tool = input.tool as AutomationToolId;
    return {
      system: buildAutomationScriptSystemPrompt(tool),
      prompt: buildAutomationScriptUserPrompt({
        tool,
        language: input.language,
        testCases: input.testCases,
        batch,
      }),
    };
  }
}
