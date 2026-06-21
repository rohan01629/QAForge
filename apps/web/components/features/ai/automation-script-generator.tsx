'use client';

import { AutomationScriptResults } from '@/components/features/ai/automation-script-results';
import { ToolLanguageSelectors } from '@/components/features/ai/tool-language-selectors';
import {
  useGenerateAutomationScript,
  useTestCases,
} from '@/lib/hooks/use-kaneai';
import type {
  AiRequestDetailDto,
  AutomationTestCaseInput,
  TestCaseDto,
} from '@qaforge/shared';
import {
  MANUAL_TEST_CASE_TEMPLATE,
  parseManualTestCases,
} from '@qaforge/shared';
import type { AutomationToolId } from '@qaforge/shared/config/automationTools.config';
import { useMemo, useState } from 'react';

interface AutomationScriptGeneratorProps {
  projectId: string | null;
  onComplete: (result: AiRequestDetailDto) => void;
}

type InputMode = 'select' | 'paste';

function mapDbTestCase(tc: TestCaseDto): AutomationTestCaseInput {
  return {
    testCaseId: tc.externalId,
    title: tc.title,
    precondition: tc.precondition ?? '',
    steps: tc.steps.map((s) => s.action),
    expectedResult: tc.expectedResult,
  };
}

export function AutomationScriptGenerator({
  projectId,
  onComplete,
}: AutomationScriptGeneratorProps) {
  const { data: projectTestCases, isLoading } = useTestCases(projectId);
  const generate = useGenerateAutomationScript(projectId);

  const [tool, setTool] = useState<AutomationToolId | ''>('');
  const [language, setLanguage] = useState('');
  const [inputMode, setInputMode] = useState<InputMode>('select');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [manualInput, setManualInput] = useState(MANUAL_TEST_CASE_TEMPLATE);
  const [parseError, setParseError] = useState<string | null>(null);
  const [model, setModel] = useState('llama-3.3-70b-versatile');
  const [result, setResult] = useState<AiRequestDetailDto | null>(null);

  const selectedTestCases = useMemo(() => {
    if (!projectTestCases) return [];
    return projectTestCases
      .filter((tc) => selectedIds.includes(tc.id))
      .map(mapDbTestCase);
  }, [projectTestCases, selectedIds]);

  const testCaseCount =
    inputMode === 'select' ? selectedTestCases.length : null;

  const canGenerate =
    !!projectId &&
    !!tool &&
    !!language &&
    !generate.isPending &&
    (inputMode === 'select' ? selectedTestCases.length > 0 : manualInput.trim().length > 0);

  const toggleCase = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canGenerate || !tool) return;

    setParseError(null);

    let testCases: AutomationTestCaseInput[];
    try {
      testCases =
        inputMode === 'select'
          ? selectedTestCases
          : parseManualTestCases(manualInput);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Invalid test case format');
      return;
    }

    if (testCases.length === 0) {
      setParseError('Add at least one test case.');
      return;
    }

    try {
      const response = await generate.mutateAsync({
        tool,
        language,
        testCases,
        model,
      });
      setResult(response);
      onComplete(response);
    } catch {
      // Error shown via generate.isError
    }
  };

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <form onSubmit={handleSubmit} className="space-y-4">
        <ToolLanguageSelectors
          tool={tool}
          language={language}
          onToolChange={(t) => {
            setTool(t);
            setLanguage('');
          }}
          onLanguageChange={setLanguage}
          disabled={generate.isPending}
        />

        <div>
          <label className="mb-1 block text-sm font-medium">Test Cases</label>
          <div className="mb-3 flex gap-2">
            <button
              type="button"
              onClick={() => setInputMode('select')}
              className={`rounded-md px-3 py-1.5 text-sm ${
                inputMode === 'select'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground'
              }`}
            >
              Select from project
            </button>
            <button
              type="button"
              onClick={() => setInputMode('paste')}
              className={`rounded-md px-3 py-1.5 text-sm ${
                inputMode === 'paste'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground'
              }`}
            >
              Paste manual
            </button>
          </div>

          {inputMode === 'select' ? (
            <div>
              <p className="mb-2 text-xs text-muted-foreground">
                Select generated or saved test cases. One script batch per test case.
              </p>
              {isLoading && (
                <p className="text-sm text-muted-foreground">Loading test cases...</p>
              )}
              {!isLoading && projectTestCases?.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  No test cases yet. Generate them in the Test Cases tab or switch to Paste manual.
                </p>
              )}
              <div className="max-h-64 space-y-2 overflow-y-auto rounded-lg border border-border p-3">
                {projectTestCases?.map((tc) => (
                  <label
                    key={tc.id}
                    className="flex cursor-pointer items-start gap-2 rounded p-2 hover:bg-muted/50"
                  >
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(tc.id)}
                      onChange={() => toggleCase(tc.id)}
                      className="mt-1"
                      disabled={generate.isPending}
                    />
                    <span>
                      <span className="font-mono text-xs text-muted-foreground">
                        {tc.externalId}
                      </span>{' '}
                      {tc.title}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          ) : (
            <div>
              <p className="mb-2 text-xs text-muted-foreground">
                Paste one or more test cases. Separate multiple cases with a line containing only{' '}
                <code>---</code>
              </p>
              <textarea
                className="min-h-[280px] w-full rounded-md border border-border bg-background px-3 py-2 font-mono text-xs"
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                disabled={generate.isPending}
              />
            </div>
          )}
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">AI Model</label>
          <select
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            value={model}
            onChange={(e) => setModel(e.target.value)}
          >
            <option value="llama-3.3-70b-versatile">
              Groq Llama 3.3 70B (recommended)
            </option>
            <option value="llama-3.1-8b-instant">Groq Llama 3.1 8B</option>
            <option value="gemini-2.0-flash">Gemini 2.0 Flash</option>
          </select>
        </div>

        {(parseError || generate.isError) && (
          <p className="text-sm text-red-600">
            {parseError ??
              (generate.error instanceof Error
                ? generate.error.message
                : 'Script generation failed')}
          </p>
        )}

        {generate.isPending && (
          <p className="text-sm text-muted-foreground">
            Generating {tool} ({language}) for{' '}
            {inputMode === 'select' ? selectedTestCases.length : 'pasted'} test case(s) —
            may take 30–90 seconds each.
          </p>
        )}

        <button
          type="submit"
          disabled={!canGenerate}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
        >
          {generate.isPending
            ? 'Generating...'
            : `Generate Automation Script${
                inputMode === 'select' && testCaseCount
                  ? ` (${testCaseCount})`
                  : ''
              }`}
        </button>
      </form>

      <AutomationScriptResults script={result?.generatedScript ?? null} />
    </div>
  );
}
