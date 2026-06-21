import type { AutomationToolId } from '../config/automationTools.config';
import { getLanguageLabel, getToolLabel } from '../config/automationTools.config';
import type { AutomationTestCaseInput } from '../schemas/automation.schema';

const PLAYWRIGHT_BEST_PRACTICES = `
Playwright best practices:
- Stable locators (getByRole, getByTestId, data-testid)
- Meaningful assertions with expect
- Page Object Model where applicable
- Test data separation
- Reusable helper functions
- Proper waits (avoid fixed sleeps; use auto-waiting)
- Clear, concise comments
`;

const SELENIUM_BEST_PRACTICES = `
Selenium best practices:
- WebDriver setup appropriate for the language
- Stable locators (By.id, By.css, data-testid)
- Explicit waits (WebDriverWait / WebDriverWait equivalents)
- Page Object Model where applicable
- TestNG/JUnit for Java when suitable
- Pytest for Python when suitable
- Proper assertions
- Reusable functions
- Clear, concise comments
`;

export const AUTOMATION_SCRIPT_SYSTEM_PROMPT = `You are an expert test automation engineer.
Generate automation code using the selected automation tool and programming language based ONLY on the provided test cases.
Do NOT invent requirements from user stories — implement only what the test cases describe.
Respond with a single valid JSON object only — no markdown fences, no prose outside JSON.

Use this EXACT schema (top-level keys only):
{
  "scenarioSummary": "Brief summary of covered test cases",
  "dependencies": "List of packages/dependencies with versions",
  "folderStructure": "Recommended project folder tree as plain text",
  "scriptPath": "relative/path/to/main test file",
  "script": "full test script source code as one JSON string",
  "pageObjectPath": "relative/path/to/page object file if applicable",
  "pageObjectCode": "full page object source code as one JSON string",
  "testData": "test data file content as plain text or JSON string",
  "setupCommands": "framework setup and dependency install commands",
  "runCommand": "command to execute the test(s)",
  "notes": "assumptions, limitations, and setup notes"
}

JSON rules (critical):
- Escape every double quote inside script and pageObjectCode as \\"
- Use \\n for newlines inside string values
- Omit pageObjectPath/pageObjectCode when Page Object Model is not used
- script must be complete and runnable`;

export function buildAutomationScriptSystemPrompt(
  tool: AutomationToolId,
): string {
  const practices =
    tool === 'playwright' ? PLAYWRIGHT_BEST_PRACTICES : SELENIUM_BEST_PRACTICES;
  return `${AUTOMATION_SCRIPT_SYSTEM_PROMPT}\n\nTarget tool: ${getToolLabel(tool)}\n${practices}`;
}

function formatTestCaseBlock(tc: AutomationTestCaseInput): string {
  const steps = tc.steps.map((s, i) => `${i + 1}. ${s}`).join('\n');
  return `[${tc.testCaseId}] ${tc.title}
Precondition: ${tc.precondition || 'None'}
Steps:
${steps}
Expected Result: ${tc.expectedResult}${tc.testData ? `\nTest Data: ${tc.testData}` : ''}`;
}

export function buildAutomationScriptUserPrompt(input: {
  tool: AutomationToolId;
  language: string;
  testCases: AutomationTestCaseInput[];
  batch?: { index: number; total: number };
}): string {
  const cases = input.testCases.map(formatTestCaseBlock).join('\n\n');
  const batchNote = input.batch
    ? `\nBATCH ${input.batch.index}/${input.batch.total} — generate ONLY for the test case(s) below.\n`
    : '';

  return `Generate automation code using the selected automation tool and language based only on the provided test cases.${batchNote}

AUTOMATION TOOL: ${getToolLabel(input.tool)}
PROGRAMMING LANGUAGE: ${getLanguageLabel(input.language)}
FRAMEWORK STYLE: Page Object Model where applicable

TEST CASES:
${cases}

Return JSON with setupCommands (framework setup), dependencies, folderStructure, script, pageObjectCode (if applicable), testData, runCommand, and notes.`;
}
