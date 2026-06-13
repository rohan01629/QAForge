import { BadRequestException, Injectable } from '@nestjs/common';
import {
  playwrightAiOutputSchema,
  testCasesAiOutputSchema,
} from '@qaforge/shared';
import type { PlaywrightAiOutput, TestCasesAiOutput } from '@qaforge/shared';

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
    const json = this.extractJson(raw);
    const result = playwrightAiOutputSchema.safeParse(json);
    if (!result.success) {
      throw new BadRequestException(
        `Invalid Playwright AI response: ${result.error.message}`,
      );
    }
    return result.data;
  }

  private extractJson(raw: string): unknown {
    const trimmed = raw.trim();
    try {
      return JSON.parse(trimmed);
    } catch {
      const match = trimmed.match(/\{[\s\S]*\}/);
      if (match) {
        return JSON.parse(match[0]);
      }
      throw new BadRequestException('AI response is not valid JSON');
    }
  }
}
