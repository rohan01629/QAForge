'use client';

import { useGenerateTestCases } from '@/lib/hooks/use-kaneai';
import type { AiRequestDetailDto } from '@qaforge/shared';
import {
  GenerationCountMode,
  TestCaseCoverageDepth,
} from '@qaforge/shared';
import { useState } from 'react';

interface UserStoryFormProps {
  projectId: string | null;
  onComplete: (result: AiRequestDetailDto) => void;
}

export function UserStoryForm({ projectId, onComplete }: UserStoryFormProps) {
  const generate = useGenerateTestCases(projectId);
  const [userStory, setUserStory] = useState('');
  const [acceptanceCriteria, setAcceptanceCriteria] = useState('');
  const [businessRequirements, setBusinessRequirements] = useState('');
  const [model, setModel] = useState('llama-3.3-70b-versatile');
  const [countMode, setCountMode] = useState<GenerationCountMode>(
    GenerationCountMode.AUTO,
  );
  const [targetCountInput, setTargetCountInput] = useState('30');
  const [coverageDepth, setCoverageDepth] = useState<TestCaseCoverageDepth>(
    TestCaseCoverageDepth.COMPREHENSIVE,
  );

  const [countError, setCountError] = useState<string | null>(null);

  const parsedTargetCount = parseInt(targetCountInput, 10);
  const effectiveTargetCount =
    Number.isFinite(parsedTargetCount) && parsedTargetCount >= 1
      ? Math.min(200, parsedTargetCount)
      : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCountError(null);

    if (countMode === GenerationCountMode.CUSTOM) {
      if (
        effectiveTargetCount == null ||
        effectiveTargetCount < 1 ||
        effectiveTargetCount > 200
      ) {
        setCountError('Enter a number between 1 and 200.');
        return;
      }
    }

    const criteria = acceptanceCriteria
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    try {
      const result = await generate.mutateAsync({
        userStory,
        acceptanceCriteria: criteria,
        businessRequirements: businessRequirements || undefined,
        model,
        countMode,
        targetCount:
          countMode === GenerationCountMode.CUSTOM
            ? effectiveTargetCount!
            : undefined,
        coverageDepth:
          countMode === GenerationCountMode.AUTO ? coverageDepth : undefined,
      });
      onComplete(result);
    } catch {
      // Error state is shown via generate.isError
    }
  };

  const estimatedBatches =
    countMode === GenerationCountMode.CUSTOM
      ? Math.ceil((effectiveTargetCount ?? 1) / 10)
      : coverageDepth === TestCaseCoverageDepth.COMPREHENSIVE
        ? 3
        : 1;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="mb-1 block text-sm font-medium">User Story</label>
        <textarea
          className="min-h-[120px] w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
          placeholder="As a customer, I want to..."
          value={userStory}
          onChange={(e) => setUserStory(e.target.value)}
          required
          minLength={10}
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium">
          Acceptance Criteria (one per line)
        </label>
        <textarea
          className="min-h-[100px] w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
          placeholder="Cart badge updates with item count&#10;Duplicate items increment quantity"
          value={acceptanceCriteria}
          onChange={(e) => setAcceptanceCriteria(e.target.value)}
          required
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium">
          Business Requirements (optional)
        </label>
        <textarea
          className="min-h-[80px] w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
          value={businessRequirements}
          onChange={(e) => setBusinessRequirements(e.target.value)}
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium">
          Number of Test Cases
        </label>
        <select
          className="rounded-md border border-border bg-background px-3 py-2 text-sm"
          value={countMode}
          onChange={(e) =>
            setCountMode(e.target.value as GenerationCountMode)
          }
        >
          <option value={GenerationCountMode.AUTO}>
            Auto (use coverage preset below)
          </option>
          <option value={GenerationCountMode.CUSTOM}>
            Custom — I choose the exact count
          </option>
        </select>
      </div>

      {countMode === GenerationCountMode.CUSTOM ? (
        <div>
          <label className="mb-1 block text-sm font-medium">
            Target test case count (1–200)
          </label>
          <input
            type="number"
            min={1}
            max={200}
            className="w-32 rounded-md border border-border bg-background px-3 py-2 text-sm"
            value={targetCountInput}
            onChange={(e) => {
              setCountError(null);
              setTargetCountInput(e.target.value);
            }}
            onBlur={() => {
              if (effectiveTargetCount != null) {
                setTargetCountInput(String(effectiveTargetCount));
              }
            }}
          />
          {countError && (
            <p className="mt-1 text-xs text-red-600">{countError}</p>
          )}
          <p className="mt-1 text-xs text-muted-foreground">
            Large counts run in batches (~10 per API call).{' '}
            {effectiveTargetCount ?? '—'} cases ≈ {estimatedBatches} batches.
          </p>
        </div>
      ) : (
        <div>
          <label className="mb-1 block text-sm font-medium">
            Coverage Depth
          </label>
          <select
            className="rounded-md border border-border bg-background px-3 py-2 text-sm"
            value={coverageDepth}
            onChange={(e) =>
              setCoverageDepth(e.target.value as TestCaseCoverageDepth)
            }
          >
            <option value={TestCaseCoverageDepth.COMPREHENSIVE}>
              Comprehensive (30+ cases — all scenarios, combinations, edge
              cases)
            </option>
            <option value={TestCaseCoverageDepth.STANDARD}>
              Standard (15+ cases — quicker)
            </option>
          </select>
        </div>
      )}

      <div>
        <label className="mb-1 block text-sm font-medium">AI Model</label>
        <select
          className="rounded-md border border-border bg-background px-3 py-2 text-sm"
          value={model}
          onChange={(e) => setModel(e.target.value)}
        >
          <optgroup label="Cloud (free, fast)">
            <option value="llama-3.3-70b-versatile">
              Groq Llama 3.3 70B (recommended)
            </option>
            <option value="llama-3.1-8b-instant">
              Groq Llama 3.1 8B (fastest)
            </option>
            <option value="gemini-2.0-flash">Gemini 2.0 Flash</option>
          </optgroup>
          <optgroup label="Local Ollama (slow on CPU)">
            <option value="llama3">llama3</option>
            <option value="qwen2.5-coder">qwen2.5-coder</option>
          </optgroup>
        </select>
        <p className="mt-1 text-xs text-muted-foreground">
          Cloud models need GROQ_API_KEY or GEMINI_API_KEY in API .env
        </p>
      </div>

      {generate.isError && (
        <p className="text-sm text-red-600">
          {generate.error instanceof Error
            ? generate.error.message
            : 'Generation failed'}
        </p>
      )}

      {generate.isPending && (
        <p className="text-sm text-muted-foreground">
          {model.startsWith('llama-3.') || model.startsWith('gemini-')
            ? `Generating in ~${estimatedBatches} batch(es) — may take ${estimatedBatches}-${estimatedBatches * 2} minutes.`
            : 'Local Ollama on CPU can take 5–10 minutes. Please keep this tab open.'}
        </p>
      )}

      <button
        type="submit"
        disabled={!projectId || generate.isPending}
        className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
      >
        {generate.isPending ? 'Generating test cases...' : 'Generate Test Cases'}
      </button>
    </form>
  );
}
