import { describe, expect, it } from 'vitest';
import {
  AUTOMATION_TOOLS,
  getLanguagesForTool,
  getToolLabel,
  isValidToolLanguagePair,
} from './automationTools.config';

describe('automationTools.config', () => {
  it('defines playwright languages', () => {
    expect(getLanguagesForTool('playwright')).toEqual([
      'typescript',
      'javascript',
      'python',
      'java',
      'csharp',
    ]);
  });

  it('defines selenium languages', () => {
    expect(getLanguagesForTool('selenium')).toContain('ruby');
    expect(getLanguagesForTool('selenium')).toContain('php');
  });

  it('validates tool-language pairs', () => {
    expect(isValidToolLanguagePair('playwright', 'typescript')).toBe(true);
    expect(isValidToolLanguagePair('playwright', 'ruby')).toBe(false);
    expect(isValidToolLanguagePair('selenium', 'ruby')).toBe(true);
    expect(isValidToolLanguagePair('cypress', 'typescript')).toBe(false);
  });

  it('returns human-readable tool labels', () => {
    expect(getToolLabel('playwright')).toBe('Playwright');
    expect(getToolLabel('selenium')).toBe('Selenium');
  });

  it('is future-ready for new tools via config only', () => {
    expect(Object.keys(AUTOMATION_TOOLS)).toEqual(['playwright', 'selenium']);
  });
});
