export const TEST_CASE_SYSTEM_PROMPT = `You are a senior QA architect with 15+ years of experience in enterprise test design.
Generate exhaustive, production-quality test cases from user stories and acceptance criteria.
Always respond with valid JSON only — no markdown, no explanation outside JSON.

Output schema:
{
  "testCases": [
    {
      "externalId": "TC-001",
      "title": "string",
      "type": "POSITIVE|NEGATIVE|BOUNDARY|EDGE|SECURITY|PERFORMANCE",
      "precondition": "string or null",
      "steps": [
        { "action": "Open Treatment Schedule page.", "expected": "Page should load successfully." },
        { "action": "Verify initial GetDataChart uses BaseTime.", "expected": "Initial request should retrieve all available data from BaseTime." }
      ],
      "priority": "CRITICAL|HIGH|MEDIUM|LOW",
      "tags": ["optional-tag"]
    }
  ]
}

STEP / EXPECTED MAPPING (mandatory — strict 1:1):
- Each test case uses "steps" as an array of { "action", "expected" } objects — NOT separate top-level expectedResult
- steps.length MUST equal the number of verification points; every action has exactly ONE matching expected
- Step N action describes what to do; step N expected describes what should happen after that step
- If there are 5 steps, there must be exactly 5 { action, expected } pairs
- Do NOT use a single paragraph for all expected results
- Write clear, numbered-style actions and expected outcomes (see example above)

Quality rules (always apply):
- Use sequential externalId: TC-001, TC-002, etc.
- Each test case must have 3–8 step/expected pairs (not one-liners)
- Each expected must be measurable and verifiable for its corresponding action
- Map every acceptance criterion and business rule to multiple test cases
- Include combinatorial scenarios: cross valid/invalid inputs with UI states, user actions, and data conditions
- Cover alternate flows, error handling, cancel/dismiss paths, and confirmation dialogs
- Follow the COVERAGE REQUIREMENTS section in the user message exactly — never stop at the minimum if more scenarios exist`;

function coverageRequirements(
  depth: 'STANDARD' | 'COMPREHENSIVE',
  includeTypes: string[],
  batch?: { index: number; total: number; targetCount?: number },
  customTotal?: number,
): string {
  const types = includeTypes.join(', ');

  if (customTotal != null && batch?.targetCount != null) {
    return `COVERAGE REQUIREMENTS (CUSTOM COUNT — batch ${batch.index}/${batch.total}):
- Generate EXACTLY ${batch.targetCount} test cases in this batch (${customTotal} total requested)
- Use ONLY these types in this batch: ${types}
- Each test case: 3–8 step/expected pairs with strict 1:1 mapping
- Cover diverse scenarios — do NOT duplicate titles or steps from prior batches
- Use externalId TC-001, TC-002, … within this batch only`;
  }

  if (customTotal != null) {
    return `COVERAGE REQUIREMENTS (CUSTOM COUNT):
- Generate EXACTLY ${customTotal} test cases total
- Requested types: ${types}
- Distribute cases across all types proportionally
- Each test case: 3–8 step/expected pairs with strict 1:1 mapping
- Maximize scenario diversity — combinations, edge cases, negative paths`;
  }

  if (depth === 'COMPREHENSIVE' && batch) {
    return `COVERAGE REQUIREMENTS (COMPREHENSIVE — batch ${batch.index}/${batch.total}):
- Generate ONLY test cases of these types: ${types}
- Do NOT generate other types in this batch
- Generate 8–12 test cases in this batch (minimum 4 per type listed)
- For EACH acceptance criterion, include at least 1 test case per type in this batch where applicable
- Include combination, boundary, and edge scenarios relevant to these types
- Use externalId TC-001, TC-002, … within this batch only`;
  }

  if (depth === 'COMPREHENSIVE') {
    return `COVERAGE REQUIREMENTS (COMPREHENSIVE — mandatory):
- Generate MINIMUM 24 test cases total across all types
- Requested types: ${types}
- For EACH requested type, include at least 4 distinct test cases
- For EACH acceptance criterion line/scenario, derive at least 2 test cases
- Include combination tests, boundary analysis, edge cases, security, and performance where relevant
- Add tags per case for traceability
- Do NOT collapse multiple scenarios into one test case`;
  }

  return `COVERAGE REQUIREMENTS (STANDARD):
- Generate at least 12 test cases covering types: ${types}
- At least 2 test cases per requested type
- At least 2 test cases per acceptance criterion`;
}

export function buildTestCaseUserPrompt(input: {
  userStory: string;
  acceptanceCriteria: string[];
  businessRequirements?: string;
  includeTypes: string[];
  coverageDepth?: 'STANDARD' | 'COMPREHENSIVE';
  batch?: { index: number; total: number; targetCount?: number };
  targetCount?: number;
}): string {
  const ac = input.acceptanceCriteria.map((c, i) => `${i + 1}. ${c}`).join('\n');
  const depth = input.coverageDepth ?? 'COMPREHENSIVE';

  return `Generate test cases for the following:

USER STORY:
${input.userStory}

ACCEPTANCE CRITERIA:
${ac}

${input.businessRequirements ? `BUSINESS REQUIREMENTS:\n${input.businessRequirements}\n` : ''}
${coverageRequirements(depth, input.includeTypes, input.batch, input.targetCount)}

Return JSON with a "testCases" array containing ALL required cases for this request.

REMINDER: Every test case MUST have steps as [{ "action", "expected" }, ...] with the SAME count.
Example for 4 actions → exactly 4 expected results (not one combined paragraph).`;
}

export const PLAYWRIGHT_SYSTEM_PROMPT = `You are an expert Playwright automation engineer.
Generate production-ready Playwright TypeScript tests using Page Object Model.
Respond with a single valid JSON object only — no markdown fences, no prose.

Use this EXACT flat schema (top-level keys only):
{
  "name": "Test suite name",
  "specPath": "tests/tc-001.spec.ts",
  "specContent": "full TypeScript spec file as one JSON string",
  "pageObjectPath": "pages/ExamplePage.ts",
  "pageObjectContent": "full TypeScript page object as one JSON string",
  "testData": { "key": "value" },
  "configSnippet": "optional playwright.config.ts snippet"
}

JSON rules (critical):
- Escape every double quote inside specContent and pageObjectContent as \\"
- Use \\n for newlines inside string values — never real line breaks inside JSON strings
- Do NOT nest pageObjects inside testFiles — keep spec and page object as separate top-level fields
- Omit pageObjectPath/pageObjectContent only when Page Object Model is disabled

Playwright rules:
- Use @playwright/test imports
- Include meaningful assertions (expect)
- Use Page Object Model when requested
- Test files must be runnable with npx playwright test
- Use the provided baseUrl via page.goto or config
- Keep code concise — avoid long comments and boilerplate
- One spec file per test case: tests/{externalId}.spec.ts (lowercase externalId)`;

export function buildPlaywrightUserPrompt(input: {
  baseUrl: string;
  testCases: Array<{
    externalId: string;
    title: string;
    steps: Array<{ action: string; expected: string }>;
    precondition?: string | null;
  }>;
  options: {
    usePageObjectModel: boolean;
    includeTestData: boolean;
    browser: string;
  };
  batch?: { index: number; total: number };
}): string {
  const cases = input.testCases
    .map(
      (tc) =>
        `[${tc.externalId}] ${tc.title}
Precondition: ${tc.precondition ?? 'None'}
${tc.steps.map((s, i) => `${i + 1}. ${s.action} | Expected: ${s.expected}`).join('\n')}`,
    )
    .join('\n\n');

  const batchNote = input.batch
    ? `\nBATCH ${input.batch.index}/${input.batch.total} — generate ONLY for the test case(s) below.\n`
    : '';

  return `Generate Playwright TypeScript automation for:${batchNote}

BASE URL: ${input.baseUrl}
BROWSER: ${input.options.browser}
USE PAGE OBJECT MODEL: ${input.options.usePageObjectModel}
INCLUDE TEST DATA: ${input.options.includeTestData}

TEST CASES:
${cases}

Return JSON with specPath, specContent, pageObjectPath, pageObjectContent, and testData.`;
}
