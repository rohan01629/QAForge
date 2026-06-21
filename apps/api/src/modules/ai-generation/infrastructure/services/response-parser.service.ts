import { BadRequestException, Injectable } from '@nestjs/common';
import {
  automationScriptOutputSchema,
  normalizeAutomationScriptRaw,
  playwrightAiOutputSchema,
  testCasesAiOutputSchema,
} from '@qaforge/shared';
import type { AutomationScriptOutput, PlaywrightAiOutput, TestCasesAiOutput } from '@qaforge/shared';

@Injectable()
export class ResponseParserService {
  parseTestCases(raw: string): TestCasesAiOutput {
    const json = this.extractJson(raw);
    const result = testCasesAiOutputSchema.safeParse(json);
    if (!result.success) {
      throw new BadRequestException(
        `Invalid test case AI response: ${result.error.message}`,
      );
    }
    return result.data;
  }

  parsePlaywright(raw: string): PlaywrightAiOutput {
    const json = this.normalizePlaywrightRaw(this.extractJson(raw));
    const result = playwrightAiOutputSchema.safeParse(json);
    if (!result.success) {
      throw new BadRequestException(
        `Invalid Playwright AI response: ${result.error.message}`,
      );
    }
    return result.data;
  }

  parseAutomationScript(raw: string): AutomationScriptOutput {
    const json = normalizeAutomationScriptRaw(this.extractJson(raw));
    const result = automationScriptOutputSchema.safeParse(json);
    if (!result.success) {
      throw new BadRequestException(
        `Invalid automation script AI response: ${result.error.message}`,
      );
    }
    return result.data;
  }

  salvageGroqAutomationScript(errorMessage: string): AutomationScriptOutput | null {
    const jsonStart = errorMessage.indexOf('{');
    if (jsonStart < 0) return null;

    try {
      const payload = JSON.parse(errorMessage.slice(jsonStart)) as {
        error?: { failed_generation?: string };
      };
      const failed = payload.error?.failed_generation;
      if (typeof failed !== 'string') return null;
      return this.parseAutomationScript(failed);
    } catch {
      return null;
    }
  }

  /** Try to recover Playwright JSON from Groq json_validate_failed errors. */
  salvageGroqPlaywright(errorMessage: string): PlaywrightAiOutput | null {
    const jsonStart = errorMessage.indexOf('{');
    if (jsonStart < 0) return null;

    try {
      const payload = JSON.parse(errorMessage.slice(jsonStart)) as {
        error?: { failed_generation?: string };
      };
      const failed = payload.error?.failed_generation;
      if (typeof failed !== 'string') return null;
      return this.parsePlaywright(failed);
    } catch {
      return null;
    }
  }

  private normalizePlaywrightRaw(json: unknown): unknown {
    if (!json || typeof json !== 'object') return json;
    const obj = json as Record<string, unknown>;

    if (obj.testFiles && typeof obj.testFiles === 'object') {
      return json;
    }

    const testFiles: Record<string, string> = {};
    if (typeof obj.specPath === 'string' && typeof obj.specContent === 'string') {
      testFiles[obj.specPath] = obj.specContent;
    }

    const pageObjects: Record<string, string> = {};
    if (
      typeof obj.pageObjectPath === 'string' &&
      typeof obj.pageObjectContent === 'string'
    ) {
      pageObjects[obj.pageObjectPath] = obj.pageObjectContent;
    }

    if (!Object.keys(testFiles).length) {
      return json;
    }

    return {
      name: typeof obj.name === 'string' ? obj.name : 'Playwright Suite',
      testFiles,
      ...(Object.keys(pageObjects).length ? { pageObjects } : {}),
      ...(obj.testData ? { testData: obj.testData } : {}),
      ...(typeof obj.configSnippet === 'string'
        ? { configSnippet: obj.configSnippet }
        : {}),
    };
  }

  private extractJson(raw: string): unknown {
    const trimmed = raw.trim();
    const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;

    try {
      return JSON.parse(candidate);
    } catch {
      const match = candidate.match(/\{[\s\S]*\}/);
      if (match) {
        return JSON.parse(match[0]);
      }
      throw new BadRequestException('AI response is not valid JSON');
    }
  }
}
