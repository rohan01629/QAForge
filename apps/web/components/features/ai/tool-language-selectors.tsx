'use client';

import {
  AUTOMATION_TOOLS,
  getLanguageLabel,
  type AutomationToolId,
} from '@qaforge/shared/config/automationTools.config';
import { useEffect, useMemo, useState } from 'react';

interface ToolLanguageSelectorsProps {
  tool: AutomationToolId | '';
  language: string;
  onToolChange: (tool: AutomationToolId) => void;
  onLanguageChange: (language: string) => void;
  disabled?: boolean;
}

export function ToolLanguageSelectors({
  tool,
  language,
  onToolChange,
  onLanguageChange,
  disabled,
}: ToolLanguageSelectorsProps) {
  const languages = useMemo(() => {
    if (!tool || !AUTOMATION_TOOLS[tool]) return [];
    return AUTOMATION_TOOLS[tool].languages;
  }, [tool]);

  useEffect(() => {
    if (tool && language && !(languages as readonly string[]).includes(language)) {
      onLanguageChange(languages[0] ?? '');
    }
  }, [tool, language, languages, onLanguageChange]);

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <label className="mb-1 block text-sm font-medium">
          Automation Tool <span className="text-red-500">*</span>
        </label>
        <select
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
          value={tool}
          onChange={(e) => onToolChange(e.target.value as AutomationToolId)}
          disabled={disabled}
          required
        >
          <option value="">Select tool...</option>
          {Object.entries(AUTOMATION_TOOLS).map(([id, cfg]) => (
            <option key={id} value={id}>
              {cfg.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium">
          Language <span className="text-red-500">*</span>
        </label>
        <select
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
          value={language}
          onChange={(e) => onLanguageChange(e.target.value)}
          disabled={disabled || !tool}
          required
        >
          <option value="">Select language...</option>
          {languages.map((lang) => (
            <option key={lang} value={lang}>
              {getLanguageLabel(lang)}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
