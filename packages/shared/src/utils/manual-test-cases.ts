import type { AutomationTestCaseInput } from '../schemas/automation.schema';

const FIELD_ALIASES: Record<string, keyof AutomationTestCaseInput | 'steps'> = {
  'test case id': 'testCaseId',
  testcaseid: 'testCaseId',
  id: 'testCaseId',
  title: 'title',
  precondition: 'precondition',
  steps: 'steps',
  'expected result': 'expectedResult',
  expectedresult: 'expectedResult',
  'test data': 'testData',
  testdata: 'testData',
};

function parseStepsBlock(lines: string[]): string[] {
  return lines
    .map((line) => line.replace(/^\s*(?:\d+[.)]\s*|[-*]\s*)/, '').trim())
    .filter(Boolean);
}

/** Parse manual test cases pasted as labeled blocks (separated by ---). */
export function parseManualTestCases(raw: string): AutomationTestCaseInput[] {
  const blocks = raw
    .split(/\n---+\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  if (blocks.length === 0) {
    throw new Error('Paste at least one test case block.');
  }

  return blocks.map((block, index) => {
    const lines = block.split('\n');
    const draft: Partial<AutomationTestCaseInput> & { steps?: string[] } = {
      steps: [],
    };
    let currentField: keyof AutomationTestCaseInput | 'steps' | null = null;
    const stepLines: string[] = [];

    for (const line of lines) {
      const fieldMatch = line.match(/^([A-Za-z ]+):\s*(.*)$/);
      if (fieldMatch) {
        const key = FIELD_ALIASES[fieldMatch[1].trim().toLowerCase()];
        if (key) {
          if (key === 'steps') {
            currentField = 'steps';
            if (fieldMatch[2].trim()) stepLines.push(fieldMatch[2].trim());
          } else {
            currentField = key;
            draft[key] = fieldMatch[2].trim() as never;
          }
          continue;
        }
      }

      if (currentField === 'steps') {
        stepLines.push(line);
      } else if (currentField && line.trim()) {
        const existing = draft[currentField];
        draft[currentField] = `${existing ? `${existing}\n` : ''}${line.trim()}` as never;
      }
    }

    const steps = parseStepsBlock(stepLines);
    const testCase: AutomationTestCaseInput = {
      testCaseId: draft.testCaseId?.trim() || `TC-${String(index + 1).padStart(3, '0')}`,
      title: draft.title?.trim() || `Test Case ${index + 1}`,
      precondition: draft.precondition?.trim() ?? '',
      steps: steps.length > 0 ? steps : ['Perform the test actions'],
      expectedResult: draft.expectedResult?.trim() || 'Expected outcome is met',
      testData: draft.testData?.trim(),
    };

    if (steps.length === 0 && !draft.expectedResult) {
      throw new Error(
        `Test case "${testCase.testCaseId}" is missing Steps and Expected Result.`,
      );
    }

    return testCase;
  });
}

export function formatTestCaseForDisplay(tc: AutomationTestCaseInput): string {
  return [
    `Test Case ID: ${tc.testCaseId}`,
    `Title: ${tc.title}`,
    `Precondition: ${tc.precondition || 'None'}`,
    'Steps:',
    ...tc.steps.map((s, i) => `${i + 1}. ${s}`),
    `Expected Result: ${tc.expectedResult}`,
    tc.testData ? `Test Data: ${tc.testData}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export const MANUAL_TEST_CASE_TEMPLATE = `Test Case ID: TC-001
Title: Example test case title
Precondition: User is on the login page
Steps:
1. Enter valid username
2. Enter valid password
3. Click Login
Expected Result: User is redirected to the dashboard
Test Data: {"username":"demo","password":"secret"}

---
Test Case ID: TC-002
Title: Second test case
Precondition: None
Steps:
1. Open homepage
Expected Result: Homepage loads successfully`;
