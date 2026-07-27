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
  /** Application under test URL, or fixture: / sample:fixture for built-in demo */
  baseUrl: z
    .string()
    .max(2000)
    .optional()
    .transform((v) => (v && v.trim() ? v.trim() : undefined))
    .pipe(
      z
        .string()
        .refine(
          (v) =>
            !v ||
            /^https?:\/\//i.test(v) ||
            /^(fixture:|sample:fixture|explore-fixture|fixture)$/i.test(v),
          {
            message:
              'baseUrl must be an http(s) URL or fixture: (built-in travel demo)',
          },
        )
        .optional(),
    ),
  browser: z.string().min(1).max(50).default('chromium'),
  headless: z.coerce.boolean().default(true),
  extraArgs: z.string().max(500).optional(),
  timeoutSeconds: z.coerce.number().int().min(60).max(14_400).default(3600),
  /** ZIP HTTP(S) URL, GitHub/GitLab repo URL, or `sample:playwright` / `sample:explore` */
  sourceUrl: z.string().min(1).max(2000).optional(),
  /** scripted = existing ZIP/smoke path (default); explore = AI website exploration */
  mode: z.enum(['scripted', 'explore']).default('scripted'),
  exploreConfig: z
    .object({
      maxSteps: z.coerce.number().int().min(5).max(200).optional(),
      maxDepth: z.coerce.number().int().min(1).max(20).optional(),
      seedGoals: z.array(z.string().min(1).max(500)).max(10).optional(),
      allowCheckout: z.coerce.boolean().optional(),
      strategy: z.enum(['happy_path', 'negative', 'mixed']).optional(),
    })
    .optional(),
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
  if (data.mode === 'explore' && !data.baseUrl) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'baseUrl (App URL) is required for AI Explore mode',
      path: ['baseUrl'],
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
