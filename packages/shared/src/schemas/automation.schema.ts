import { z } from 'zod';
import { isValidToolLanguagePair } from '../config/automationTools.config';

export const automationToolSchema = z.enum(['playwright', 'selenium']);

export const automationTestCaseInputSchema = z.object({
  testCaseId: z.string().min(1),
  title: z.string().min(1),
  precondition: z.string().optional().default(''),
  steps: z.array(z.string().min(1)).min(1),
  expectedResult: z.string().min(1),
  testData: z.string().optional(),
});

export type AutomationTestCaseInput = z.infer<
  typeof automationTestCaseInputSchema
>;

export const generateAutomationScriptInputSchema = z
  .object({
    tool: automationToolSchema,
    language: z.string().min(1, 'Language is required'),
    testCases: z.array(automationTestCaseInputSchema).min(1),
    model: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (!isValidToolLanguagePair(data.tool, data.language)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Language "${data.language}" is not supported for ${data.tool}`,
        path: ['language'],
      });
    }
  });

export type GenerateAutomationScriptInput = z.infer<
  typeof generateAutomationScriptInputSchema
>;

export const automationScriptOutputSchema = z.object({
  scenarioSummary: z.string().optional(),
  dependencies: z.string(),
  folderStructure: z.string(),
  script: z.string(),
  scriptPath: z.string().optional(),
  pageObjectCode: z.string().optional(),
  pageObjectPath: z.string().optional(),
  testData: z.string().optional(),
  setupCommands: z.string().optional(),
  runCommand: z.string(),
  notes: z.string(),
});

export type AutomationScriptOutput = z.infer<
  typeof automationScriptOutputSchema
>;

export function normalizeAutomationScriptRaw(json: unknown): unknown {
  if (!json || typeof json !== 'object') return json;
  const obj = json as Record<string, unknown>;

  if (typeof obj.script === 'string') {
    return json;
  }

  return json;
}
