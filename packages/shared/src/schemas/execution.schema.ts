import { z } from 'zod';
import { EXECUTION_FRAMEWORK_IDS } from '../config/frameworks.config';

const frameworkEnum = z.enum([
  EXECUTION_FRAMEWORK_IDS[0],
  ...EXECUTION_FRAMEWORK_IDS.slice(1),
] as [string, ...string[]]);

export const createExecutionInputSchema = z.object({
  name: z.string().min(1).max(200),
  framework: frameworkEnum,
  environment: z.string().min(1).max(100).default('local'),
  /** Application under test (e.g. https://liveplus-qa.linqx.io) */
  baseUrl: z
    .string()
    .max(2000)
    .optional()
    .transform((v) => (v && v.trim() ? v.trim() : undefined))
    .pipe(z.string().url().optional()),
  browser: z.string().min(1).max(50).default('chromium'),
  headless: z.coerce.boolean().default(true),
  extraArgs: z.string().max(500).optional(),
  timeoutSeconds: z.coerce.number().int().min(60).max(14_400).default(3600),
  /** ZIP HTTP(S) URL, GitHub/GitLab repo URL, or `sample:playwright` */
  sourceUrl: z.string().min(1).max(2000).optional(),
  /** Per-run login — never persisted to DB; Redis TTL only */
  authUsername: z
    .string()
    .max(320)
    .optional()
    .transform((v) => (v && v.trim() ? v.trim() : undefined)),
  authPassword: z
    .string()
    .max(500)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
}).superRefine((data, ctx) => {
  const hasUser = Boolean(data.authUsername);
  const hasPass = Boolean(data.authPassword);
  if (hasUser !== hasPass) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Provide both authUsername and authPassword, or neither',
      path: hasUser ? ['authPassword'] : ['authUsername'],
    });
  }
});

export type CreateExecutionInput = z.infer<typeof createExecutionInputSchema>;

export const executionLogEventSchema = z.object({
  sequence: z.number().int().nonnegative(),
  level: z.enum(['DEBUG', 'INFO', 'WARN', 'ERROR']),
  source: z.string(),
  message: z.string(),
  timestamp: z.string(),
});

export type ExecutionLogEvent = z.infer<typeof executionLogEventSchema>;
