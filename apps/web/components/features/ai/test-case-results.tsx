'use client';

import type { TestCaseDto } from '@qaforge/shared';
import { useState } from 'react';

interface TestCaseResultsProps {
  testCases: TestCaseDto[];
}

function formatTestCasesForCopy(testCases: TestCaseDto[]): string {
  return testCases
    .map((tc) => {
      const steps = tc.steps
        .map((s, i) => `${i + 1}. ${s.action}`)
        .join('\n');
      const expected = tc.steps
        .map((s, i) => `${i + 1}. ${s.expected}`)
        .join('\n');

      return [
        `${tc.externalId}: ${tc.title}`,
        `Type: ${tc.type} | Priority: ${tc.priority}`,
        tc.precondition ? `Precondition: ${tc.precondition}` : null,
        '',
        'Steps:',
        steps,
        '',
        'Expected:',
        expected,
      ]
        .filter((line) => line !== null)
        .join('\n');
    })
    .join('\n\n' + '─'.repeat(40) + '\n\n');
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
        <h3 className="text-lg font-semibold">
          Generated Test Cases ({testCases.length})
        </h3>
        <button
          type="button"
          onClick={handleCopyAll}
          className="rounded-md border border-border bg-background px-3 py-1.5 text-sm font-medium hover:bg-muted"
        >
          {copied ? 'Copied!' : 'Copy all test cases'}
        </button>
      </div>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="px-4 py-2 text-left">ID</th>
              <th className="px-4 py-2 text-left">Title</th>
              <th className="px-4 py-2 text-left">Type</th>
              <th className="px-4 py-2 text-left">Priority</th>
              <th className="px-4 py-2 text-left">Steps</th>
              <th className="px-4 py-2 text-left">Expected</th>
            </tr>
          </thead>
          <tbody>
            {testCases.map((tc) => (
              <tr key={tc.id} className="border-t border-border align-top">
                <td className="px-4 py-2 font-mono text-xs">{tc.externalId}</td>
                <td className="px-4 py-2 font-medium">{tc.title}</td>
                <td className="px-4 py-2">
                  <span className="rounded bg-muted px-2 py-0.5 text-xs">
                    {tc.type}
                  </span>
                </td>
                <td className="px-4 py-2">{tc.priority}</td>
                <td className="max-w-sm px-4 py-2">
                  <ol className="list-decimal space-y-1 pl-4">
                    {tc.steps.map((step, i) => (
                      <li key={i}>{step.action}</li>
                    ))}
                  </ol>
                </td>
                <td className="max-w-sm px-4 py-2 text-muted-foreground">
                  <ol className="list-decimal space-y-1 pl-4">
                    {tc.steps.map((step, i) => (
                      <li key={i}>{step.expected}</li>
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
