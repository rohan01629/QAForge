import { z } from 'zod';
import { WEBSITE_CATEGORIES } from './types';

export const exploreModeConfigSchema = z.object({
  maxSteps: z.coerce.number().int().min(5).max(200).default(25),
  maxDepth: z.coerce.number().int().min(1).max(20).default(5),
  seedGoals: z.array(z.string().min(1).max(500)).max(10).optional(),
  allowCheckout: z.coerce.boolean().default(false),
  strategy: z.enum(['happy_path', 'negative', 'mixed']).default('happy_path'),
});

export type ExploreModeConfigInput = z.infer<typeof exploreModeConfigSchema>;

export const websiteCategorySchema = z.enum(
  WEBSITE_CATEGORIES as unknown as [string, ...string[]],
);

export const locatorHintSchema = z.object({
  strategy: z.enum(['role', 'label', 'testid', 'text', 'css', 'xpath']),
  role: z.string().optional(),
  name: z.string().optional(),
  testId: z.string().optional(),
  text: z.string().optional(),
  css: z.string().optional(),
  xpath: z.string().optional(),
});

export const candidateActionSchema = z.object({
  id: z.string(),
  kind: z.enum([
    'click',
    'fill',
    'select',
    'navigate',
    'assert',
    'wait',
    'scroll',
    'press',
  ]),
  rationale: z.string(),
  locatorHint: locatorHintSchema,
  value: z.string().optional(),
  risk: z.enum(['low', 'medium', 'high']),
  module: z.string().optional(),
});

export const decideNextResponseSchema = z.object({
  actionId: z.string().nullable(),
  stop: z.boolean().default(false),
  stopReason: z.string().optional(),
  rationale: z.string().optional(),
});
