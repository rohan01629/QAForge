import { describe, expect, it } from 'vitest';
import {
  candidateActionSchema,
  exploreModeConfigSchema,
} from './schemas';
import { inferCategoryFromText, primaryJourney } from './categories';
import { createExecutionInputSchema } from '../schemas/execution.schema';

describe('exploration schemas', () => {
  it('defaults explore config safely', () => {
    const cfg = exploreModeConfigSchema.parse({});
    expect(cfg.maxSteps).toBe(25);
    expect(cfg.allowCheckout).toBe(false);
    expect(cfg.strategy).toBe('happy_path');
  });

  it('validates candidate actions', () => {
    const action = candidateActionSchema.parse({
      id: 'a1',
      kind: 'click',
      rationale: 'Open Hotels',
      locatorHint: { strategy: 'testid', testId: 'hotels' },
      risk: 'low',
    });
    expect(action.kind).toBe('click');
  });
});

describe('category inference', () => {
  it('detects travel sites', () => {
    const result = inferCategoryFromText(
      'Book flights hotels trains buses holidays on MakeMyTrip',
    );
    expect(['TRAVEL', 'HOTEL_BOOKING']).toContain(result.category);
    expect(result.confidence).toBeGreaterThan(0.3);
  });

  it('detects ecommerce', () => {
    const result = inferCategoryFromText('Add to cart checkout wishlist shop');
    expect(result.category).toBe('E_COMMERCE');
  });

  it('provides journey templates', () => {
    const journey = primaryJourney('TRAVEL');
    expect(journey.goals.length).toBeGreaterThan(0);
  });
});

describe('createExecution explore mode (smoke-compatible defaults)', () => {
  it('defaults to scripted mode without explore fields', () => {
    const parsed = createExecutionInputSchema.parse({
      name: 'Smoke',
      framework: 'playwright',
      sourceUrl: 'sample:playwright',
    });
    expect(parsed.mode).toBe('scripted');
    expect(parsed.exploreConfig).toBeUndefined();
  });

  it('requires baseUrl for explore mode', () => {
    const parsed = createExecutionInputSchema.safeParse({
      name: 'Explore',
      framework: 'playwright',
      mode: 'explore',
      sourceUrl: 'sample:explore',
    });
    expect(parsed.success).toBe(false);
  });

  it('accepts explore mode with baseUrl', () => {
    const parsed = createExecutionInputSchema.parse({
      name: 'Explore',
      framework: 'playwright',
      mode: 'explore',
      baseUrl: 'https://example.com',
      sourceUrl: 'sample:explore',
      exploreConfig: { maxSteps: 20, allowCheckout: false },
    });
    expect(parsed.mode).toBe('explore');
    expect(parsed.exploreConfig?.maxSteps).toBe(20);
  });
});
