import { ScriptLanguage } from '../enums';

const LANGUAGE_SLUG_TO_PRISMA: Record<string, ScriptLanguage> = {
  typescript: ScriptLanguage.TYPESCRIPT,
  javascript: ScriptLanguage.JAVASCRIPT,
  python: ScriptLanguage.PYTHON,
  java: ScriptLanguage.JAVA,
  csharp: ScriptLanguage.CSHARP,
  ruby: ScriptLanguage.RUBY,
  php: ScriptLanguage.PHP,
};

export function languageSlugToScriptLanguage(slug: string): ScriptLanguage {
  return LANGUAGE_SLUG_TO_PRISMA[slug] ?? ScriptLanguage.TYPESCRIPT;
}

export function scriptLanguageToSlug(language: ScriptLanguage): string {
  const map: Record<ScriptLanguage, string> = {
    [ScriptLanguage.TYPESCRIPT]: 'typescript',
    [ScriptLanguage.JAVASCRIPT]: 'javascript',
    [ScriptLanguage.PYTHON]: 'python',
    [ScriptLanguage.JAVA]: 'java',
    [ScriptLanguage.CSHARP]: 'csharp',
    [ScriptLanguage.RUBY]: 'ruby',
    [ScriptLanguage.PHP]: 'php',
  };
  return map[language] ?? 'typescript';
}
