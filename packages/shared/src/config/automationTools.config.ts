/**
 * Central registry of supported automation tools and their languages.
 * Add new tools here (Cypress, Appium, etc.) — UI and validation read from this file only.
 */
export const AUTOMATION_TOOLS = {
  playwright: {
    label: 'Playwright',
    languages: [
      'typescript',
      'javascript',
      'python',
      'java',
      'csharp',
    ] as const,
  },
  selenium: {
    label: 'Selenium',
    languages: [
      'java',
      'python',
      'javascript',
      'typescript',
      'csharp',
      'ruby',
      'php',
    ] as const,
  },
} as const;

export type AutomationToolId = keyof typeof AUTOMATION_TOOLS;

export type AutomationLanguageId =
  (typeof AUTOMATION_TOOLS)[AutomationToolId]['languages'][number];

export const AUTOMATION_TOOL_IDS = Object.keys(
  AUTOMATION_TOOLS,
) as AutomationToolId[];

export function getToolLabel(tool: AutomationToolId): string {
  return AUTOMATION_TOOLS[tool].label;
}

export function getLanguagesForTool(
  tool: AutomationToolId,
): readonly AutomationLanguageId[] {
  return AUTOMATION_TOOLS[tool].languages;
}

export function isValidToolLanguagePair(
  tool: string,
  language: string,
): tool is AutomationToolId {
  if (!(tool in AUTOMATION_TOOLS)) return false;
  return (AUTOMATION_TOOLS[tool as AutomationToolId].languages as readonly string[]).includes(
    language,
  );
}

export function getLanguageLabel(language: string): string {
  const labels: Record<string, string> = {
    typescript: 'TypeScript',
    javascript: 'JavaScript',
    python: 'Python',
    java: 'Java',
    csharp: 'C# / .NET',
    ruby: 'Ruby',
    php: 'PHP',
  };
  return labels[language] ?? language;
}
