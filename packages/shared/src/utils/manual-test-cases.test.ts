import { describe, expect, it } from 'vitest';
import { parseManualTestCases } from './manual-test-cases';

describe('parseManualTestCases', () => {
  it('parses a single manual test case block', () => {
    const raw = `Test Case ID: TC-001
Title: Login
Precondition: None
Steps:
1. Open app
2. Login
Expected Result: Home page loads`;

    const cases = parseManualTestCases(raw);
    expect(cases).toHaveLength(1);
    expect(cases[0].testCaseId).toBe('TC-001');
    expect(cases[0].steps).toEqual(['Open app', 'Login']);
  });

  it('parses multiple blocks separated by ---', () => {
    const raw = `Test Case ID: TC-001
Title: First
Steps:
1. Step A
Expected Result: Pass A
---
Test Case ID: TC-002
Title: Second
Steps:
1. Step B
Expected Result: Pass B`;

    const cases = parseManualTestCases(raw);
    expect(cases).toHaveLength(2);
    expect(cases[1].testCaseId).toBe('TC-002');
  });
});
