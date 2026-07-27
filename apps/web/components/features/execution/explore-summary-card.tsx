'use client';

type ExploreSummary = {
  mode?: string;
  category?: string;
  stopReason?: string;
  bugCount?: number;
  actionsPerformed?: number;
  screenshots?: number;
  formsFilled?: number;
  visitedPages?: number;
};

type PageGraphEdge = { from?: string; to?: string; via?: string };

type Props = {
  summary?: Record<string, unknown> | null;
  /** Optional nav graph from explore-report when available client-side */
  pageGraph?: PageGraphEdge[];
};

export function ExploreSummaryCard({ summary, pageGraph }: Props) {
  if (!summary || summary.mode !== 'explore') return null;
  const s = summary as ExploreSummary;
  const edges = pageGraph?.slice(0, 12) ?? [];
  const navFailed =
    s.stopReason === 'NavigationFailed' ||
    s.stopReason === 'BlockedByProtection';

  return (
    <div className="rounded-lg border border-border p-4 space-y-3">
      <div>
        <h2 className="font-semibold">AI Explore summary</h2>
        <p className="text-xs text-muted-foreground">
          Category, coverage, and findings from exploratory run
        </p>
      </div>
      {navFailed && (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
          App URL never loaded — Live browser had no page to show (0 actions).
          Check stop reason and logs for timeout / bot-block / network errors.
        </p>
      )}
      <dl className="grid gap-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">Category</dt>
          <dd>{s.category ?? '—'}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Stop reason</dt>
          <dd>{s.stopReason ?? '—'}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Actions</dt>
          <dd>{s.actionsPerformed ?? 0}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Bugs / findings</dt>
          <dd>{s.bugCount ?? 0}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Screenshots</dt>
          <dd>{s.screenshots ?? 0}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Pages visited</dt>
          <dd>{s.visitedPages ?? 0}</dd>
        </div>
      </dl>
      {edges.length > 0 && (
        <div>
          <h3 className="mb-1 text-sm font-medium">Coverage / navigation</h3>
          <ul className="max-h-40 overflow-auto text-xs text-muted-foreground space-y-1">
            {edges.map((e, i) => (
              <li key={i}>
                {shortUrl(e.from)} → {shortUrl(e.to)}
                {e.via ? ` (${e.via})` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function shortUrl(u?: string): string {
  if (!u) return '?';
  try {
    const parsed = new URL(u);
    return `${parsed.pathname}${parsed.search}`.slice(0, 60) || '/';
  } catch {
    return u.slice(0, 60);
  }
}
