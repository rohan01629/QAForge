'use client';

import {
  useGeneratePlaywright,
  useTestCases,
} from '@/lib/hooks/use-kaneai';
import type { AiRequestDetailDto } from '@qaforge/shared';
import { useState } from 'react';

interface PlaywrightGeneratorProps {
  projectId: string | null;
  onComplete: (result: AiRequestDetailDto) => void;
}

export function PlaywrightGenerator({
  projectId,
  onComplete,
}: PlaywrightGeneratorProps) {
  const { data: testCases, isLoading } = useTestCases(projectId);
  const generate = useGeneratePlaywright(projectId);
  const [selected, setSelected] = useState<string[]>([]);
  const [baseUrl, setBaseUrl] = useState('https://staging.example.com');
  const [scriptResult, setScriptResult] = useState<AiRequestDetailDto | null>(
    null,
  );

  const toggleCase = (id: string) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleGenerate = async () => {
    try {
      const result = await generate.mutateAsync({
        testCaseIds: selected,
        baseUrl,
      });
      setScriptResult(result);
      onComplete(result);
    } catch {
      // Error state is shown via generate.isError
    }
  };

  const script = scriptResult?.generatedScript;

  return (
    <div className="space-y-6">
      <div>
        <label className="mb-1 block text-sm font-medium">Base URL</label>
        <input
          type="url"
          className="w-full max-w-lg rounded-md border border-border bg-background px-3 py-2 text-sm"
          value={baseUrl}
          onChange={(e) => setBaseUrl(e.target.value)}
        />
      </div>

      <div>
        <h3 className="mb-2 text-sm font-medium">Select Test Cases</h3>
        <p className="mb-2 text-xs text-muted-foreground">
          One Playwright script is generated per selected test case.
        </p>
        {isLoading && <p className="text-sm text-muted-foreground">Loading...</p>}
        {!isLoading && testCases?.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No test cases yet. Generate test cases first.
          </p>
        )}
        <div className="max-h-64 space-y-2 overflow-y-auto rounded-lg border border-border p-3">
          {testCases?.map((tc) => (
            <label
              key={tc.id}
              className="flex cursor-pointer items-start gap-2 rounded p-2 hover:bg-muted/50"
            >
              <input
                type="checkbox"
                checked={selected.includes(tc.id)}
                onChange={() => toggleCase(tc.id)}
                className="mt-1"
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

      {generate.isError && (
        <p className="text-sm text-red-600">
          {generate.error instanceof Error
            ? generate.error.message
            : 'Generation failed'}
        </p>
      )}

      {generate.isPending && selected.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Generating {selected.length} script(s) from selected test cases — may
          take {selected.length * 30}–{selected.length * 60} seconds.
        </p>
      )}

      <button
        type="button"
        onClick={handleGenerate}
        disabled={
          !projectId || selected.length === 0 || generate.isPending
        }
        className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
      >
        {generate.isPending
          ? 'Generating Playwright scripts...'
          : `Generate Playwright Scripts${selected.length > 0 ? ` (${selected.length})` : ''}`}
      </button>

      {script && (
        <div className="space-y-4">
          <h3 className="text-lg font-semibold">{script.name}</h3>
          {Object.entries(script.testFiles).map(([file, content]) => (
            <div key={file}>
              <p className="mb-1 font-mono text-xs text-muted-foreground">
                {file}
              </p>
              <pre className="max-h-96 overflow-auto rounded-lg border border-border bg-muted/30 p-4 text-xs">
                {content}
              </pre>
            </div>
          ))}
          {script.pageObjects &&
            Object.entries(script.pageObjects).map(([file, content]) => (
              <div key={file}>
                <p className="mb-1 font-mono text-xs text-muted-foreground">
                  {file}
                </p>
                <pre className="max-h-96 overflow-auto rounded-lg border border-border bg-muted/30 p-4 text-xs">
                  {content}
                </pre>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
