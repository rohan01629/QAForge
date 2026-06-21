import { z } from 'zod';
import {
  AiRequestType,
  GenerationCountMode,
  Priority,
  TestCaseCoverageDepth,
  TestCaseType,
} from '../enums';
import { paginationQuerySchema } from './pagination.schema';

export const testCaseStepSchema = z.object({
  action: z.string().min(1),
  expected: z.string().min(1),
});

export type TestCaseStep = z.infer<typeof testCaseStepSchema>;

export const generateTestCasesInputSchema = z.object({
  userStory: z.string().min(10, 'User story must be at least 10 characters'),
  acceptanceCriteria: z.array(z.string().min(1)).min(1),
  businessRequirements: z.string().optional(),
  model: z.string().optional(),
  coverageDepth: z
    .nativeEnum(TestCaseCoverageDepth)
    .optional()
    .default(TestCaseCoverageDepth.COMPREHENSIVE),
  countMode: z
    .nativeEnum(GenerationCountMode)
    .optional()
    .default(GenerationCountMode.AUTO),
  targetCount: z.number().int().min(1).max(200).optional(),
  includeTypes: z
    .array(z.nativeEnum(TestCaseType))
    .optional()
    .default([
      TestCaseType.POSITIVE,
      TestCaseType.NEGATIVE,
      TestCaseType.BOUNDARY,
      TestCaseType.EDGE,
      TestCaseType.SECURITY,
      TestCaseType.PERFORMANCE,
    ]),
}).superRefine((data, ctx) => {
  if (
    data.countMode === GenerationCountMode.CUSTOM &&
    data.targetCount == null
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'targetCount is required when countMode is CUSTOM',
      path: ['targetCount'],
    });
  }
});

export type GenerateTestCasesInput = z.infer<
  typeof generateTestCasesInputSchema
>;

/** Normalize AI variants (step/expected pairs, parallel arrays) before validation. */
function normalizeTestCaseRaw(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') return raw;
  const tc = raw as Record<string, unknown>;

  const topLevelExpected =
    typeof tc.expectedResult === 'string'
      ? tc.expectedResult
      : typeof tc.expectedResults === 'string'
        ? tc.expectedResults
        : null;

  if (Array.isArray(tc.steps) && tc.steps.length > 0) {
    const first = tc.steps[0];

    if (typeof first === 'string') {
      const actions = tc.steps as string[];
      let expecteds: string[] = [];

      if (Array.isArray(tc.expectedResults)) {
        expecteds = (tc.expectedResults as string[]).map(String);
      } else if (topLevelExpected) {
        expecteds = splitNumberedLines(topLevelExpected);
      }

      tc.steps = actions.map((action, i) => ({
        action: action.replace(/^\d+\.\s*/, '').trim(),
        expected: (expecteds[i] ?? '').trim(),
      }));
      delete tc.expectedResults;
      delete tc.expectedResult;
    } else if (first && typeof first === 'object') {
      tc.steps = (tc.steps as Record<string, unknown>[]).map((s, i) => {
        const expectedFromStep = String(
          s.expected ?? s.expectedResult ?? s.result ?? '',
        ).trim();
        const expectedLines = topLevelExpected
          ? splitNumberedLines(topLevelExpected)
          : [];
        return {
          action: String(s.action ?? s.step ?? '').trim(),
          expected: expectedFromStep || (expectedLines[i] ?? '').trim(),
        };
      });
      delete tc.expectedResult;
      delete tc.expectedResults;
    }
  }

  return tc;
}

function splitNumberedLines(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.replace(/^\d+\.\s*/, '').trim())
    .filter(Boolean);
}

export const generatedTestCaseSchema = z
  .preprocess(normalizeTestCaseRaw, z.object({
    externalId: z.string(),
    title: z.string(),
    type: z.nativeEnum(TestCaseType),
    precondition: z.string().optional().nullable(),
    steps: z.array(testCaseStepSchema).min(2, 'Each test case needs at least 2 step/expected pairs'),
    priority: z.nativeEnum(Priority),
    tags: z.array(z.string()).optional().default([]),
  }))
  .superRefine((tc, ctx) => {
    const empty = tc.steps.find((s) => !s.action.trim() || !s.expected.trim());
    if (empty) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Each step must have a non-empty action and matching expected result',
      });
    }
  });

export const testCasesAiOutputSchema = z.object({
  testCases: z.array(generatedTestCaseSchema).min(1),
});

export type GeneratedTestCase = z.infer<typeof generatedTestCaseSchema>;
export type TestCasesAiOutput = z.infer<typeof testCasesAiOutputSchema>;

export const playwrightOptionsSchema = z.object({
  usePageObjectModel: z.boolean().default(true),
  includeTestData: z.boolean().default(true),
  browser: z.enum(['chromium', 'firefox', 'webkit']).default('chromium'),
});

export const generatePlaywrightInputSchema = z.object({
  testCaseIds: z.array(z.string().uuid()).min(1),
  baseUrl: z.string().url(),
  name: z.string().optional(),
  model: z.string().optional(),
  options: playwrightOptionsSchema.optional().default({}),
});

export type GeneratePlaywrightInput = z.infer<
  typeof generatePlaywrightInputSchema
>;

export const playwrightAiOutputSchema = z.object({
  name: z.string(),
  testFiles: z.record(z.string(), z.string()),
  pageObjects: z.record(z.string(), z.string()).optional(),
  testData: z.record(z.string(), z.unknown()).optional(),
  configSnippet: z.string().optional(),
});

export type PlaywrightAiOutput = z.infer<typeof playwrightAiOutputSchema>;

export const aiHistoryQuerySchema = paginationQuerySchema.extend({
  type: z.nativeEnum(AiRequestType).optional(),
});

export type AiHistoryQuery = z.infer<typeof aiHistoryQuerySchema>;
