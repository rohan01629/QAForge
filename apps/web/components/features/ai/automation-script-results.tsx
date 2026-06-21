'use client';

import type { GeneratedScriptDto } from '@qaforge/shared';
import { cn } from '@/lib/utils';
import { useMemo, useState } from 'react';

const outputTabs = [
  { id: 'frameworkSetup', label: 'Framework Setup' },
  { id: 'dependencies', label: 'Dependencies' },
  { id: 'folderStructure', label: 'Folder Structure' },
  { id: 'pageObject', label: 'Page Object' },
  { id: 'script', label: 'Test Script' },
  { id: 'testData', label: 'Test Data File' },
  { id: 'runCommand', label: 'Run Command' },
  { id: 'notes', label: 'Notes' },
] as const;

type OutputTab = (typeof outputTabs)[number]['id'];

interface AutomationScriptResultsProps {
  script: GeneratedScriptDto | null;
}

function buildPanels(script: GeneratedScriptDto): Record<OutputTab, string> {
  const mainScript = Object.entries(script.testFiles)
    .map(([path, content]) => `// ${path}\n${content}`)
    .join('\n\n');
  const pageObject = script.pageObjects
    ? Object.entries(script.pageObjects)
        .map(([path, content]) => `// ${path}\n${content}`)
        .join('\n\n')
    : '';
  const testDataRaw =
    script.testData && typeof script.testData === 'object'
      ? JSON.stringify(script.testData, null, 2)
      : String(script.testData ?? '');

  return {
    frameworkSetup: script.configSnippet ?? 'No framework setup provided.',
    dependencies: script.dependencies ?? 'No dependencies listed.',
    folderStructure: script.folderStructure ?? 'No folder structure provided.',
    pageObject: pageObject || 'No page object generated.',
    script: mainScript || 'No test script generated.',
    testData: testDataRaw || 'No test data file generated.',
    runCommand: script.runCommand ?? 'No run command provided.',
    notes: script.notes ?? script.scenarioSummary ?? 'No notes.',
  };
}

function formatAllSectionsForCopy(panels: Record<OutputTab, string>): string {
  return outputTabs
    .map((t) => `=== ${t.label} ===\n\n${panels[t.id]}`)
    .join('\n\n');
}

function CodeBlock({ content }: { content: string }) {
  return (
    <pre className="max-h-[32rem] overflow-auto rounded-lg border border-border bg-muted/30 p-4 text-xs whitespace-pre-wrap">
      {content}
    </pre>
  );
}

export function AutomationScriptResults({ script }: AutomationScriptResultsProps) {
  const [tab, setTab] = useState<OutputTab>('script');
  const [copied, setCopied] = useState<'tab' | 'all' | null>(null);

  const panels = useMemo(
    () => (script ? buildPanels(script) : null),
    [script],
  );

  const copyText = async (text: string, scope: 'tab' | 'all') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(scope);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied(null);
    }
  };

  if (!script || !panels) {
    return (
      <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
        Generated script output will appear here.
      </div>
    );
  }

  const activeLabel = outputTabs.find((t) => t.id === tab)?.label ?? 'Output';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1 rounded-lg border border-border bg-muted/30 p-1">
          {outputTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                tab === t.id
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => copyText(formatAllSectionsForCopy(panels), 'all')}
          className="rounded-md border border-border bg-background px-3 py-1.5 text-sm font-medium hover:bg-muted"
        >
          {copied === 'all' ? 'Copied!' : 'Copy all sections'}
        </button>
      </div>

      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-medium">{activeLabel}</h3>
          <button
            type="button"
            onClick={() => copyText(panels[tab], 'tab')}
            className="rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium hover:bg-muted"
          >
            {copied === 'tab' ? 'Copied!' : `Copy ${activeLabel}`}
          </button>
        </div>
        <CodeBlock content={panels[tab]} />
      </div>

      <p className="text-xs text-muted-foreground">
        {script.framework} · {script.language} · {script.name}
      </p>
    </div>
  );
}
