import { describe, expect, it } from 'vitest';
import {
  AUTOMATION_SCRIPT_SYSTEM_PROMPT,
  buildAutomationScriptSystemPrompt,
  buildAutomationScriptUserPrompt,
} from './automation.prompts';

describe('automation.prompts', () => {
  it('instructs to use only provided test cases', () => {
    expect(AUTOMATION_SCRIPT_SYSTEM_PROMPT).toContain('based ONLY on the provided test cases');
    expect(AUTOMATION_SCRIPT_SYSTEM_PROMPT).not.toContain('USER STORY');
  });

  it('includes tool-specific best practices for playwright', () => {
    const prompt = buildAutomationScriptSystemPrompt('playwright');
    expect(prompt).toContain('Playwright');
  });

  it('builds user prompt from test cases only', () => {
    const prompt = buildAutomationScriptUserPrompt({
      tool: 'selenium',
      language: 'java',
      testCases: [
        {
          testCaseId: 'TC-001',
          title: 'Login test',
          precondition: 'On login page',
          steps: ['Enter credentials', 'Submit'],
          expectedResult: 'Dashboard visible',
        },
      ],
    });

    expect(prompt).toContain('Selenium');
    expect(prompt).toContain('[TC-001] Login test');
    expect(prompt).toContain('Expected Result: Dashboard visible');
    expect(prompt).not.toContain('Acceptance Criteria');
  });
});
