import { describe, expect, it } from 'vitest';
import { generateAutomationScriptInputSchema } from './automation.schema';

describe('generateAutomationScriptInputSchema', () => {
  const validBase = {
    tool: 'playwright',
    language: 'typescript',
    testCases: [
      {
        testCaseId: 'TC-001',
        title: 'Add item to cart',
        precondition: 'User is logged in',
        steps: ['Open product page', 'Click Add to Cart'],
        expectedResult: 'Cart count increases by 1',
        testData: '{"sku":"ABC"}',
      },
    ],
  };

  it('accepts valid playwright + typescript with test cases', () => {
    const result = generateAutomationScriptInputSchema.safeParse(validBase);
    expect(result.success).toBe(true);
  });

  it('accepts valid selenium + python', () => {
    const result = generateAutomationScriptInputSchema.safeParse({
      ...validBase,
      tool: 'selenium',
      language: 'python',
    });
    expect(result.success).toBe(true);
  });

  it('rejects invalid tool-language pair', () => {
    const result = generateAutomationScriptInputSchema.safeParse({
      ...validBase,
      tool: 'playwright',
      language: 'ruby',
    });
    expect(result.success).toBe(false);
  });

  it('requires at least one test case', () => {
    const result = generateAutomationScriptInputSchema.safeParse({
      tool: 'playwright',
      language: 'typescript',
      testCases: [],
    });
    expect(result.success).toBe(false);
  });

  it('requires steps on each test case', () => {
    const result = generateAutomationScriptInputSchema.safeParse({
      ...validBase,
      testCases: [{ ...validBase.testCases[0], steps: [] }],
    });
    expect(result.success).toBe(false);
  });
});
