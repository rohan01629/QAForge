'use client';

import type { TestCaseDto } from '@qaforge/shared';
import { useState } from 'react';

interface TestCaseResultsProps {
  testCases: TestCaseDto[];
}

function formatTestCasesForCopy(testCases: TestCaseDto[]): string {
  const header = ['Test Title', 'Test Steps', 'Expected Result'].join('\t');
  const rows = testCases.map((tc) => {
    const title = `${tc.externalId} ${tc.type}: ${tc.title}`;
    const steps = tc.steps.map((s, i) => `${i + 1}. ${s.action}`).join('\n');
    const expected = tc.steps
      .map((s, i) => `${i + 1}. ${s.expected}`)
      .join('\n');
    return [title, steps, expected].join('\t');
  });
  return [header, ...rows].join('\n');
}

export function TestCaseResults({ testCases }: TestCaseResultsProps) {
  const [copied, setCopied] = useState(false);

  if (testCases.length === 0) return null;

  const handleCopyAll = async () => {
    try {
      await navigator.clipboard.writeText(formatTestCasesForCopy(testCases));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-lg font-semibold">
            Generated Test Cases ({testCases.length})
          </h3>
          <p className="text-xs text-muted-foreground">
            Each row shows matching step/expected pairs (1:1 mapping).
          </p>
        </div>
        <button
          type="button"
          onClick={handleCopyAll}
          className="rounded-md border border-border bg-background px-3 py-1.5 text-sm font-medium hover:bg-muted"
        >
          {copied ? 'Copied!' : 'Copy all test cases'}
        </button>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full min-w-[720px] border-collapse text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="w-[28%] border border-border px-3 py-2 text-left font-semibold">
                Test Title
              </th>
              <th className="w-[36%] border border-border px-3 py-2 text-left font-semibold">
                Test Steps
              </th>
              <th className="w-[36%] border border-border px-3 py-2 text-left font-semibold">
                Expected Result
              </th>
            </tr>
          </thead>
          <tbody>
            {testCases.map((tc) => (
              <tr key={tc.id} className="align-top">
                <td className="border border-border px-3 py-3">
                  <p className="font-medium">{tc.title}</p>
                  <p className="mt-1 font-mono text-xs text-muted-foreground">
                    {tc.externalId}
                  </p>
                  <p className="mt-1 text-xs">
                    <span className="rounded bg-muted px-1.5 py-0.5">{tc.type}</span>
                    {' · '}
                    {tc.priority}
                  </p>
                  {tc.precondition ? (
                    <p className="mt-2 text-xs text-muted-foreground">
                      Pre: {tc.precondition}
                    </p>
                  ) : null}
                </td>
                <td className="border border-border px-3 py-3">
                  <ol className="list-decimal space-y-2 pl-5">
                    {tc.steps.map((step, i) => (
                      <li key={i} className="leading-snug">
                        {step.action}
                      </li>
                    ))}
                  </ol>
                </td>
                <td className="border border-border px-3 py-3">
                  <ol className="list-decimal space-y-2 pl-5">
                    {tc.steps.map((step, i) => (
                      <li key={i} className="leading-snug text-muted-foreground">
                        {step.expected}
                      </li>
                    ))}
                  </ol>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
