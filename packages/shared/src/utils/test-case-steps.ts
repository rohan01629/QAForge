import type { TestCaseStep } from '../schemas/kaneai.schema';

/** Format step/expected pairs as numbered expected-result text for storage/export. */
export function formatExpectedResult(steps: TestCaseStep[]): string {
  return steps.map((s, i) => `${i + 1}. ${s.expected}`).join('\n');
}

/** Parse steps from DB JSON — supports new {action,expected}[] and legacy string[]. */
export function parseStoredSteps(steps: unknown): TestCaseStep[] {
  if (!Array.isArray(steps) || steps.length === 0) return [];

  const first = steps[0];
  if (typeof first === 'object' && first !== null && 'action' in first) {
    return (steps as Array<{ action: string; expected?: string }>).map(
      (s) => ({
        action: s.action,
        expected: s.expected ?? '',
      }),
    );
  }

  if (typeof first === 'string') {
    return (steps as string[]).map((action) => ({ action, expected: '' }));
  }

  return [];
}

/** Merge legacy string steps + single expectedResult into pairs when possible. */
export function parseLegacyTestCaseSteps(
  steps: unknown,
  expectedResult: string,
): TestCaseStep[] {
  const parsed = parseStoredSteps(steps);
  if (parsed.length === 0) return [];

  const hasExpected = parsed.some((s) => s.expected.trim());
  if (hasExpected) return parsed;

  const expectedLines = expectedResult
    .split('\n')
    .map((line) => line.replace(/^\d+\.\s*/, '').trim())
    .filter(Boolean);

  return parsed.map((s, i) => ({
    action: s.action,
    expected: expectedLines[i] ?? expectedResult,
  }));
}
