'use client';

import { ExploreSummaryCard } from '@/components/features/execution/explore-summary-card';
import { LiveBrowserPanel } from '@/components/features/execution/live-browser-panel';
import {
  ExecutionSummaryCards,
  LiveLogsPanel,
} from '@/components/features/execution/live-logs-panel';
import { executionApi } from '@/lib/api-client/execution';
import type { ExecutionJobDetailDto } from '@qaforge/shared';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

export default function ExecutionDetailsPage() {
  const params = useParams<{ jobId: string }>();
  const jobId = params.jobId;
  const [job, setJob] = useState<ExecutionJobDetailDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const detail = await executionApi.get(jobId);
      setJob(detail);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load execution');
    }
  }, [jobId]);

  useEffect(() => {
    void refresh();
    const t = setInterval(() => void refresh(), 5000);
    return () => clearInterval(t);
  }, [refresh]);

  const exploreSummary = (job?.report?.summary as Record<string, unknown> | undefined) ?? null;
  const exploreStop =
    typeof exploreSummary?.stopReason === 'string'
      ? exploreSummary.stopReason
      : undefined;
  const exploreNavFailed =
    exploreSummary?.mode === 'explore' &&
    (exploreStop === 'NavigationFailed' || exploreStop === 'BlockedByProtection');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/executions" className="text-sm text-muted-foreground underline">
            ← Execution Center
          </Link>
          <h1 className="mt-2 text-3xl font-bold">
            {job?.name ?? 'Execution details'}
          </h1>
          <p className="text-sm text-muted-foreground">{jobId}</p>
        </div>
        <div className="flex gap-2">
          {job?.report?.htmlReportPath && (
            <button
              type="button"
              onClick={() => void executionApi.downloadHtmlReport(jobId)}
              className="rounded-md border border-border px-3 py-1.5 text-sm"
            >
              Download HTML Report
            </button>
          )}
          {job &&
            !['PASSED', 'COMPLETED', 'FAILED', 'CANCELLED', 'TIMEOUT'].includes(
              job.status,
            ) && (
              <button
                type="button"
                onClick={() =>
                  void executionApi.cancel(jobId).then(() => refresh())
                }
                className="rounded-md border border-border px-3 py-1.5 text-sm"
              >
                Cancel
              </button>
            )}
        </div>
      </div>

      {error && (
        <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <ExecutionSummaryCards job={job} />
      <ExploreSummaryCard summary={exploreSummary} />

      {job &&
        !['PASSED', 'COMPLETED', 'FAILED', 'CANCELLED', 'TIMEOUT'].includes(
          job.status,
        ) && (
          <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
            Headless mode means no browser window appears on your desktop. Watch
            this page: when the run finishes, <strong>Status</strong> becomes{' '}
            <strong>PASSED</strong> or <strong>FAILED</strong>, and the Passed /
            Failed counts fill in. First run also downloads Chromium (can take a
            few minutes with quiet logs).
          </p>
        )}

      {exploreNavFailed && (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
          Exploration never started: the App URL did not load in Chromium
          {exploreStop ? ` (${exploreStop})` : ''}. Live browser stayed blank /
          on a Chrome error page — that is expected when navigation fails (bot
          walls, timeouts, network blocks). Try a reachable staging/demo site
          you control; MakeMyTrip often blocks automated browsers.
        </p>
      )}

      {job?.status === 'PASSED' && !exploreNavFailed && (
        <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
          {exploreSummary?.mode === 'explore'
            ? 'Exploration finished. Check the AI Explore summary and artifacts for steps, screenshots, and findings.'
            : 'All tests passed. Use Download HTML Report if available, or check Artifacts below.'}
        </p>
      )}

      {job?.status === 'FAILED' && (
        <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          {exploreSummary?.mode === 'explore'
            ? 'Exploration failed (often App URL unreachable or blocked). Scroll Live logs for the error, then check explore-report.json in Artifacts.'
            : 'Run finished with failures. Scroll Live logs for the error, then check Artifacts / HTML report.'}
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-border p-4 text-sm">
          <h2 className="mb-2 font-semibold">Environment</h2>
          <dl className="space-y-1 text-muted-foreground">
            <div>Framework: {job?.framework ?? '—'}</div>
            <div>Browser: {job?.browser ?? '—'}</div>
            <div>Environment: {job?.environment ?? '—'}</div>
            <div>Headless: {job ? String(job.headless) : '—'}</div>
            <div>Worker: {job?.workerId ?? '—'}</div>
            <div>Container: {job?.containerId ?? '—'}</div>
          </dl>
        </div>
        <div className="rounded-lg border border-border p-4 text-sm">
          <h2 className="mb-2 font-semibold">Artifacts</h2>
          {(job?.artifacts?.length ?? 0) === 0 ? (
            <p className="text-muted-foreground">No artifacts yet</p>
          ) : (
            <ul className="space-y-1">
              {job!.artifacts.map((a) => (
                <li key={a.id}>
                  {a.artifactType}: {a.fileName ?? a.path}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Live browser</h2>
          <LiveBrowserPanel
            jobId={jobId}
            enabled={job ? job.headless === false : true}
          />
        </section>
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Live logs</h2>
          <LiveLogsPanel jobId={jobId} onComplete={() => void refresh()} />
        </section>
      </div>

      {job?.errorMessage && (
        <p className="rounded-md border border-border bg-muted/30 p-3 text-sm">
          {job.errorMessage}
        </p>
      )}
    </div>
  );
}
