'use client';

import { ProjectSelector } from '@/components/features/ai/project-selector';
import { ExploreModePanel } from '@/components/features/execution/explore-mode-panel';
import { ExploreSummaryCard } from '@/components/features/execution/explore-summary-card';
import { LiveBrowserPanel } from '@/components/features/execution/live-browser-panel';
import {
  ExecutionSummaryCards,
  LiveLogsPanel,
} from '@/components/features/execution/live-logs-panel';
import { executionApi } from '@/lib/api-client/execution';
import type {
  CreateExecutionResponseDto,
  ExecutionFrameworkOptionDto,
  ExecutionJobDetailDto,
  ExecutionJobSummaryDto,
} from '@qaforge/shared';
import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';

export function ExecutionCenter() {
  const [projectId, setProjectId] = useState<string | null>(null);
  const [frameworks, setFrameworks] = useState<ExecutionFrameworkOptionDto[]>(
    [],
  );
  const [framework, setFramework] = useState('playwright');
  const [name, setName] = useState('Smoke run');
  const [environment, setEnvironment] = useState('local');
  const [baseUrl, setBaseUrl] = useState('');
  const [browser, setBrowser] = useState('chromium');
  const [headless, setHeadless] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState('sample:playwright');
  const [sourceMode, setSourceMode] = useState<'url' | 'zip'>('url');
  const [runMode, setRunMode] = useState<'scripted' | 'explore'>('scripted');
  const [exploreOptions, setExploreOptions] = useState({
    maxSteps: 40,
    maxDepth: 5,
    seedGoalsText: '',
    allowCheckout: false,
    strategy: 'happy_path' as 'happy_path' | 'negative' | 'mixed',
  });
  const [authUsername, setAuthUsername] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [activeJob, setActiveJob] = useState<ExecutionJobDetailDto | null>(
    null,
  );
  const [history, setHistory] = useState<ExecutionJobSummaryDto[]>([]);

  useEffect(() => {
    const stored = localStorage.getItem('qaforge:projectId');
    if (stored) setProjectId(stored);
  }, []);

  useEffect(() => {
    if (projectId) localStorage.setItem('qaforge:projectId', projectId);
  }, [projectId]);

  useEffect(() => {
    executionApi
      .listFrameworks()
      .then((list) => {
        setFrameworks(list);
        if (list[0]) {
          setFramework(list[0].id);
          setBrowser(list[0].defaultBrowser);
        }
      })
      .catch(() => setFrameworks([]));
  }, []);

  const selectedFramework = frameworks.find((f) => f.id === framework);

  const refreshHistory = useCallback(async () => {
    if (!projectId) return;
    try {
      const res = await executionApi.list(projectId);
      setHistory(res.data);
    } catch {
      /* ignore */
    }
  }, [projectId]);

  useEffect(() => {
    void refreshHistory();
  }, [refreshHistory]);

  const refreshActive = useCallback(async () => {
    if (!activeJobId) return;
    try {
      const detail = await executionApi.get(activeJobId);
      setActiveJob((prev) => {
        if (
          prev &&
          prev.id === detail.id &&
          prev.status === detail.status &&
          prev.durationMs === detail.durationMs &&
          prev.passed === detail.passed &&
          prev.failed === detail.failed &&
          prev.skipped === detail.skipped &&
          prev.report?.passed === detail.report?.passed &&
          prev.report?.failed === detail.report?.failed
        ) {
          return prev;
        }
        return detail;
      });
    } catch {
      /* ignore */
    }
  }, [activeJobId]);

  const onLiveStatus = useCallback(() => {
    void refreshActive();
  }, [refreshActive]);

  const onLiveComplete = useCallback(() => {
    void refreshActive();
    void refreshHistory();
  }, [refreshActive, refreshHistory]);

  useEffect(() => {
    void refreshActive();
    if (!activeJobId) return;
    const t = setInterval(() => void refreshActive(), 4000);
    return () => clearInterval(t);
  }, [activeJobId, refreshActive]);

  const setMode = (mode: 'scripted' | 'explore') => {
    setRunMode(mode);
    if (mode === 'explore') {
      setSourceUrl('sample:explore');
      setSourceMode('url');
      setFramework('playwright');
      setBrowser('chromium');
      setName('AI Explore run');
    } else if (sourceUrl === 'sample:explore') {
      setSourceUrl('sample:playwright');
      setName('Smoke run');
    }
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!projectId) {
      setError('Select a project');
      return;
    }
    if (runMode === 'explore' && !baseUrl.trim()) {
      setError('App URL is required for AI Explore');
      return;
    }
    if (sourceMode === 'zip' && !file) {
      setError('Upload a ZIP file or switch to Project URL');
      return;
    }
    if (sourceMode === 'url' && !sourceUrl.trim()) {
      setError('Enter a project URL or use sample:playwright / sample:explore');
      return;
    }
    if (Boolean(authUsername.trim()) !== Boolean(authPassword)) {
      setError('Provide both username and password, or leave both empty');
      return;
    }
    setPending(true);
    setError(null);
    try {
      const seedGoals = exploreOptions.seedGoalsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const result: CreateExecutionResponseDto = await executionApi.create(
        projectId,
        {
          file: sourceMode === 'zip' ? file : null,
          sourceUrl: sourceMode === 'url' ? sourceUrl.trim() : undefined,
          name,
          framework,
          environment,
          baseUrl: baseUrl.trim() || undefined,
          browser,
          headless,
          mode: runMode,
          exploreConfig:
            runMode === 'explore'
              ? {
                  maxSteps: exploreOptions.maxSteps,
                  maxDepth: exploreOptions.maxDepth,
                  seedGoals: seedGoals.length ? seedGoals : undefined,
                  allowCheckout: exploreOptions.allowCheckout,
                  strategy: exploreOptions.strategy,
                }
              : undefined,
          authUsername: authUsername.trim() || undefined,
          authPassword: authPassword || undefined,
        },
      );
      setActiveJobId(result.jobId);
      setAuthPassword('');
      await refreshHistory();
      await refreshActive();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start execution');
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Execution Center</h1>
        <p className="text-muted-foreground">
          Run Playwright or Selenium from a project URL (or built-in sample) in
          isolated Docker containers
        </p>
      </div>

      <ProjectSelector value={projectId} onChange={setProjectId} />

      <form
        onSubmit={onSubmit}
        className="grid gap-4 rounded-lg border border-border p-6 lg:grid-cols-2"
      >
        <div className="lg:col-span-2 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setMode('scripted')}
            className={`rounded-md px-3 py-1.5 text-sm ${
              runMode === 'scripted'
                ? 'bg-primary text-primary-foreground'
                : 'border border-border'
            }`}
          >
            Scripted smoke
          </button>
          <button
            type="button"
            onClick={() => setMode('explore')}
            className={`rounded-md px-3 py-1.5 text-sm ${
              runMode === 'explore'
                ? 'bg-primary text-primary-foreground'
                : 'border border-border'
            }`}
          >
            AI Explore
          </button>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Framework</label>
          <select
            value={framework}
            onChange={(e) => {
              setFramework(e.target.value);
              const fw = frameworks.find((f) => f.id === e.target.value);
              if (fw) setBrowser(fw.defaultBrowser);
            }}
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
          >
            {frameworks.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Execution name</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Environment</label>
          <input
            value={environment}
            onChange={(e) => setEnvironment(e.target.value)}
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">
            App URL (site under test)
          </label>
          <input
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="https://www.example.com or fixture:"
            required={runMode === 'explore'}
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
          />
          <p className="mt-1 text-xs text-muted-foreground">
            Any site you are authorized to test. Bot-hardened sites (e.g.
            MakeMyTrip) often block automation — use a demo below to see Live
            explore working.
          </p>
          {runMode === 'explore' && (
            <div className="mt-2 flex flex-wrap gap-2">
              {[
                { label: 'Built-in travel demo', url: 'fixture:' },
                { label: 'DemoQA', url: 'https://demoqa.com/' },
                { label: 'Sauce Demo', url: 'https://www.saucedemo.com/' },
                {
                  label: 'The Internet',
                  url: 'https://the-internet.herokuapp.com/',
                },
              ].map((preset) => (
                <button
                  key={preset.url}
                  type="button"
                  onClick={() => {
                    setBaseUrl(preset.url);
                    setExploreOptions((prev) => ({
                      ...prev,
                      seedGoalsText:
                        preset.url === 'fixture:'
                          ? 'Search hotels for Agra\nOpen a hotel result\nVerify details'
                          : prev.seedGoalsText,
                    }));
                  }}
                  className="rounded-md border border-border px-2.5 py-1 text-xs hover:bg-muted"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {runMode === 'explore' && (
          <ExploreModePanel
            value={exploreOptions}
            onChange={setExploreOptions}
          />
        )}

        <div className="lg:col-span-2 rounded-md border border-border p-3 space-y-3">
          <div>
            <p className="text-sm font-medium">Login credentials (optional)</p>
            <p className="text-xs text-muted-foreground">
              Paste only if the app requires sign-in. Password is masked, used
              only for this run, not saved in history, and redacted from logs.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">Username</label>
              <input
                type="text"
                autoComplete="username"
                value={authUsername}
                onChange={(e) => setAuthUsername(e.target.value)}
                placeholder="qa-user@example.com"
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Password</label>
              <input
                type="password"
                autoComplete="current-password"
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Browser</label>
          <select
            value={browser}
            onChange={(e) => setBrowser(e.target.value)}
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
          >
            {(selectedFramework?.browsers ?? ['chromium']).map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2 space-y-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSourceMode('url')}
              className={`rounded-md px-3 py-1.5 text-sm ${
                sourceMode === 'url'
                  ? 'bg-primary text-primary-foreground'
                  : 'border border-border'
              }`}
            >
              Project URL
            </button>
            <button
              type="button"
              onClick={() => setSourceMode('zip')}
              disabled={runMode === 'explore'}
              className={`rounded-md px-3 py-1.5 text-sm ${
                sourceMode === 'zip'
                  ? 'bg-primary text-primary-foreground'
                  : 'border border-border'
              } disabled:opacity-50`}
            >
              Upload ZIP
            </button>
          </div>

          {sourceMode === 'url' ? (
            <div>
              <label className="mb-1 block text-sm font-medium">
                Project URL
              </label>
              <input
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="sample:playwright  or  https://github.com/org/repo"
                readOnly={runMode === 'explore'}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
              />
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMode('scripted');
                    setSourceUrl('sample:playwright');
                    setFramework('playwright');
                    setBrowser('chromium');
                    setName('Built-in Playwright sample');
                  }}
                  className="rounded-md border border-border px-2.5 py-1 text-xs hover:bg-muted"
                >
                  Use built-in sample
                </button>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {runMode === 'explore' ? (
                  <>
                    AI Explore uses <code>sample:explore</code> runner
                    automatically.
                  </>
                ) : (
                  <>
                    Use <code>sample:playwright</code> for the fastest test, a
                    public GitHub repo URL, or a direct <code>.zip</code> link.
                  </>
                )}
              </p>
            </div>
          ) : (
            <div>
              <label className="mb-1 block text-sm font-medium">
                Upload automation ZIP
              </label>
              <input
                type="file"
                accept=".zip,application/zip"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="w-full text-sm"
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Must include package.json / pom.xml / requirements.txt, a tests
                folder, and framework config.
              </p>
            </div>
          )}
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={headless}
            onChange={(e) => setHeadless(e.target.checked)}
          />
          Headless — checked: silent run (no live stream). Unchecked: live
          stream inside the app only (no desktop window).
        </label>

        <div className="flex items-end justify-end">
          <button
            type="submit"
            disabled={pending || !projectId}
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
          >
            {pending ? 'Queuing…' : runMode === 'explore' ? 'Explore' : 'Run'}
          </button>
        </div>

        {error && (
          <p className="lg:col-span-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}
      </form>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Active run</h2>
          {activeJob?.report?.htmlReportPath && (
            <button
              type="button"
              onClick={() =>
                void executionApi
                  .downloadHtmlReport(activeJobId!)
                  .catch((err) =>
                    setError(
                      err instanceof Error ? err.message : 'Download failed',
                    ),
                  )
              }
              className="text-sm underline"
            >
              Download Report
            </button>
          )}
        </div>
        <ExecutionSummaryCards job={activeJob} />
        <ExploreSummaryCard
          summary={
            (activeJob?.report?.summary as
              | Record<string, unknown>
              | undefined) ?? null
          }
        />
        <div className="grid gap-3 lg:grid-cols-2">
          <LiveBrowserPanel
            jobId={activeJobId}
            enabled={activeJob ? activeJob.headless === false : !headless}
          />
          <LiveLogsPanel
            jobId={activeJobId}
            onStatus={onLiveStatus}
            onComplete={onLiveComplete}
          />
        </div>
        {activeJobId && (
          <Link
            href={`/executions/${activeJobId}`}
            className="inline-block text-sm underline"
          >
            Open details
          </Link>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Execution history</h2>
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="px-3 py-2">Name</th>
                <th className="px-3 py-2">Framework</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Duration</th>
                <th className="px-3 py-2">Pass / Fail</th>
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {history.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-3 py-6 text-center text-muted-foreground"
                  >
                    No executions yet
                  </td>
                </tr>
              )}
              {history.map((row) => (
                <tr key={row.id} className="border-t border-border">
                  <td className="px-3 py-2">{row.name}</td>
                  <td className="px-3 py-2">{row.framework}</td>
                  <td className="px-3 py-2">{row.status}</td>
                  <td className="px-3 py-2">
                    {row.durationMs != null
                      ? `${(row.durationMs / 1000).toFixed(1)}s`
                      : '—'}
                  </td>
                  <td className="px-3 py-2">
                    {row.passed ?? '—'} / {row.failed ?? '—'}
                  </td>
                  <td className="px-3 py-2">
                    {new Date(row.createdAt).toLocaleString()}
                  </td>
                  <td className="px-3 py-2">
                    <Link
                      href={`/executions/${row.id}`}
                      className="underline"
                      onClick={() => setActiveJobId(row.id)}
                    >
                      Open
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
