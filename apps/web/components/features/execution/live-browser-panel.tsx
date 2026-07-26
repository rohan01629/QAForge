'use client';

import { getAccessToken } from '@/lib/auth/session';
import { useEffect, useState } from 'react';

type FramePayload = {
  type: 'frame' | 'status' | 'error';
  mimeType?: string;
  data?: string;
  message?: string;
  pageUrl?: string;
  timestamp?: string;
};

interface LiveBrowserPanelProps {
  jobId: string | null;
  /** When false (headless run), do not connect to screencast */
  enabled?: boolean;
}

function hostLabel(pageUrl: string) {
  try {
    const u = new URL(pageUrl);
    return u.host || 'browser';
  } catch {
    return 'browser';
  }
}

/**
 * Trump-card live view: Chromium screencast framed like a separate browser window.
 * Only active when Headless is unchecked (stream in-app, never a desktop window).
 */
export function LiveBrowserPanel({
  jobId,
  enabled = true,
}: LiveBrowserPanelProps) {
  const [src, setSrc] = useState<string | null>(null);
  const [status, setStatus] = useState('Idle');
  const [alive, setAlive] = useState(false);
  const [pageUrl, setPageUrl] = useState('about:blank');

  useEffect(() => {
    if (!jobId || !enabled) {
      setSrc(null);
      setStatus(enabled ? 'Idle' : 'Headless');
      setAlive(false);
      setPageUrl('about:blank');
      return;
    }

    const token = getAccessToken();
    const base = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/v1';
    const url = `${base}/executions/${jobId}/browser/stream${
      token ? `?access_token=${encodeURIComponent(token)}` : ''
    }`;

    const es = new EventSource(url);
    setStatus('Connecting…');
    setAlive(true);

    const onPayload = (raw: string) => {
      try {
        const data = JSON.parse(raw) as FramePayload;
        if (data.pageUrl) setPageUrl(data.pageUrl);

        if (data.type === 'frame' && data.data) {
          setSrc(`data:${data.mimeType ?? 'image/jpeg'};base64,${data.data}`);
          setStatus('Live');
        } else if (data.type === 'status') {
          if (data.message === 'waiting_for_browser') setStatus('Starting…');
          else if (data.message === 'screencast_started') setStatus('Live');
          else if (data.message === 'screencast_stopped') {
            setStatus('Ended');
            setAlive(false);
          } else if (data.message === 'navigated') setStatus('Live');
          else setStatus(data.message ?? 'Status');
        } else if (data.type === 'error') {
          setStatus(data.message ?? 'Error');
        }
      } catch {
        /* ignore */
      }
    };

    es.addEventListener('frame', (ev) => onPayload((ev as MessageEvent).data));
    es.addEventListener('status', (ev) => onPayload((ev as MessageEvent).data));
    es.addEventListener('error', (ev) => {
      if ((ev as MessageEvent).data) onPayload((ev as MessageEvent).data);
    });
    es.onmessage = (ev) => onPayload(ev.data);

    return () => {
      es.close();
      setAlive(false);
    };
  }, [jobId, enabled]);

  const isLive = alive && status === 'Live';
  const secure = pageUrl.startsWith('https://');

  return (
    <div className="overflow-hidden rounded-xl border border-zinc-700/80 bg-zinc-900 shadow-[0_20px_50px_-24px_rgba(0,0,0,0.85)] ring-1 ring-white/5">
      <div
        className="flex items-center gap-3 border-b border-zinc-800 px-3 py-2"
        style={{
          background: 'linear-gradient(180deg, #3a3a3e 0%, #2c2c30 100%)',
        }}
      >
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-[#ff5f57] shadow-inner" />
          <span className="h-3 w-3 rounded-full bg-[#febc2e] shadow-inner" />
          <span className="h-3 w-3 rounded-full bg-[#28c840] shadow-inner" />
        </div>
        <div className="min-w-0 flex-1 text-center">
          <p className="truncate text-xs font-medium text-zinc-200">
            {!enabled
              ? 'Live stream off (headless)'
              : src
                ? hostLabel(pageUrl)
                : 'QAForge Live Session'}
            <span className="text-zinc-500"> — Chromium</span>
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
              isLive
                ? 'bg-red-500/20 text-red-300 ring-1 ring-red-500/40'
                : 'bg-zinc-700/60 text-zinc-400'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isLive ? 'animate-pulse bg-red-400' : 'bg-zinc-500'
              }`}
            />
            {!enabled ? 'Off' : isLive ? 'Live' : status}
          </span>
        </div>
      </div>

      <div
        className="flex items-center gap-2 border-b border-zinc-800 px-3 py-2"
        style={{ background: '#252528' }}
      >
        <div className="hidden items-center gap-1 sm:flex">
          <span className="rounded px-1.5 py-0.5 text-zinc-500">←</span>
          <span className="rounded px-1.5 py-0.5 text-zinc-500">→</span>
          <span className="rounded px-1.5 py-0.5 text-zinc-500">↻</span>
        </div>
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-zinc-700/80 bg-zinc-950/80 px-3 py-1.5">
          <span
            className={`shrink-0 text-[10px] font-semibold ${
              secure && enabled ? 'text-emerald-400' : 'text-zinc-500'
            }`}
          >
            {enabled && secure ? 'HTTPS' : 'HTTP'}
          </span>
          <input
            readOnly
            value={
              !enabled
                ? 'Headless mode — uncheck Headless to stream in the app'
                : jobId
                  ? pageUrl
                  : 'Uncheck Headless, then Run to stream here…'
            }
            className="min-w-0 flex-1 truncate bg-transparent text-xs text-zinc-200 outline-none"
            aria-label="Current page URL"
          />
        </div>
      </div>

      <div className="relative flex min-h-[300px] items-center justify-center bg-[#0b0b0c]">
        {!enabled ? (
          <div className="px-6 py-16 text-center">
            <p className="text-sm text-zinc-400">
              Headless is on — no live stream. Uncheck Headless to watch
              execution in this window (no separate desktop browser).
            </p>
          </div>
        ) : src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt={`Live browser — ${pageUrl}`}
            className="max-h-[520px] w-full object-contain object-top"
          />
        ) : (
          <div className="px-6 py-16 text-center">
            <p className="text-sm text-zinc-400">
              {jobId
                ? 'Waiting for Chromium… URL and page will appear here.'
                : 'Uncheck Headless and Run to open a live session here.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
