'use client';

import { getAccessToken } from '@/lib/auth/session';
import type { ExecutionJobDetailDto } from '@qaforge/shared';
import { useEffect, useRef, useState } from 'react';

type LogLine = {
  sequence: number;
  level: string;
  source: string;
  message: string;
  timestamp: string;
};

interface LiveLogsPanelProps {
  jobId: string | null;
  onStatus?: (status: string) => void;
  onComplete?: () => void;
}

export function LiveLogsPanel({
  jobId,
  onStatus,
  onComplete,
}: LiveLogsPanelProps) {
  const [logs, setLogs] = useState<LogLine[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);
  const onStatusRef = useRef(onStatus);
  const onCompleteRef = useRef(onComplete);
  onStatusRef.current = onStatus;
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!jobId) {
      setLogs([]);
      return;
    }

    const token = getAccessToken();
    const base = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/v1';
    const url = `${base}/executions/${jobId}/logs/stream${
      token ? `?access_token=${encodeURIComponent(token)}` : ''
    }`;

    const es = new EventSource(url);
    setLogs([]);

    const push = (data: LogLine) => {
      setLogs((prev) => {
        if (prev.some((l) => l.sequence === data.sequence)) return prev;
        return [...prev, data].sort((a, b) => a.sequence - b.sequence);
      });
    };

    es.addEventListener('log', (ev) => {
      try {
        push(JSON.parse((ev as MessageEvent).data) as LogLine);
      } catch {
        /* ignore */
      }
    });

    es.addEventListener('status', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data) as { status?: string };
        if (data.status) onStatusRef.current?.(data.status);
      } catch {
        /* ignore */
      }
    });

    es.addEventListener('complete', () => {
      onCompleteRef.current?.();
      es.close();
    });

    es.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(ev.data) as LogLine & { status?: string };
        if (parsed.sequence != null) push(parsed);
        if (parsed.status) onStatusRef.current?.(parsed.status);
      } catch {
        /* ignore */
      }
    };

    es.onerror = () => {
      // browser will retry; leave open unless complete
    };

    return () => es.close();
  }, [jobId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'auto' });
  }, [logs]);

  if (!jobId) {
    return (
      <div className="rounded-lg border border-dashed border-border p-6 text-sm text-muted-foreground">
        Live logs will appear here after you start a run.
      </div>
    );
  }

  return (
    <div className="max-h-96 overflow-auto rounded-lg border border-border bg-zinc-950 p-3 font-mono text-xs text-zinc-100">
      {logs.length === 0 && (
        <p className="text-zinc-400">Waiting for logs…</p>
      )}
      {logs.map((l) => (
        <div key={l.sequence} className="whitespace-pre-wrap break-all">
          <span className="text-zinc-500">
            [{new Date(l.timestamp).toLocaleTimeString()}]
          </span>{' '}
          <span className="text-sky-400">[{l.source}]</span>{' '}
          <span
            className={
              l.level === 'ERROR'
                ? 'text-red-400'
                : l.level === 'WARN'
                  ? 'text-amber-300'
                  : 'text-zinc-100'
            }
          >
            {l.message}
          </span>
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
}

export function ExecutionSummaryCards({
  job,
}: {
  job: ExecutionJobDetailDto | null;
}) {
  if (!job) return null;
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <Stat label="Status" value={job.status} />
      <Stat
        label="Duration"
        value={
          job.durationMs != null
            ? `${(job.durationMs / 1000).toFixed(1)}s`
            : '—'
        }
      />
      <Stat label="Passed" value={String(job.report?.passed ?? job.passed ?? '—')} />
      <Stat label="Failed" value={String(job.report?.failed ?? job.failed ?? '—')} />
      <Stat
        label="Skipped"
        value={String(job.report?.skipped ?? job.skipped ?? '—')}
      />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
    </div>
  );
}
