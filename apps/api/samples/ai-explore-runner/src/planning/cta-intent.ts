/**
 * Generic CTA intent — prefer entering the app under test; avoid sales/marketing exits.
 * No product-specific names (e.g. Live+); works for any App URL / seed goals.
 */

/** Opens / continues into the application (product picker, SSO landing, workspace gate). */
export const ENTER_APP_CTA_RE =
  /\b(continue|open|launch|enter|access|start|get started|go to app|use app|open app|enter app|open workspace|go to dashboard|open dashboard|proceed|let'?s go)\b/i;

/** Leaves the product under test for sales, billing, or support funnels. */
export const MARKETING_EXIT_CTA_RE =
  /\b(contact sales|contact us|talk to sales|book a (demo|call)|request (a )?demo|schedule (a )?demo|buy now|pricing|get a quote|request quote|subscribe|upgrade plan|free trial|download brochure|learn more|watch (the )?video|chat with (us|support)|support chat)\b/i;

export type CtaIntent = 'enter_app' | 'marketing_exit' | 'neutral';

export function classifyCtaIntent(text: string): CtaIntent {
  const t = text.trim();
  if (!t) return 'neutral';
  if (MARKETING_EXIT_CTA_RE.test(t)) return 'marketing_exit';
  if (ENTER_APP_CTA_RE.test(t)) return 'enter_app';
  return 'neutral';
}

/**
 * Score a click candidate for exploratory QA.
 * Higher = better to try next. Marketing exits are strongly negative.
 */
export function scoreCtaIntent(opts: {
  rationale: string;
  context?: string;
  kind: string;
  goals?: string[];
  pageUrl?: string;
}): number {
  if (opts.kind !== 'click') return 0;

  const label = opts.rationale;
  const ctx = `${opts.rationale} ${opts.context ?? ''}`;
  const hay = ctx.toLowerCase();
  const intent = classifyCtaIntent(label) !== 'neutral'
    ? classifyCtaIntent(label)
    : classifyCtaIntent(ctx);

  let s = 0;
  if (intent === 'enter_app') s += 22;
  if (intent === 'marketing_exit') s -= 30;

  // Demote account chrome and vague labels so explore stays in the product
  if (/user-dropdown|page-header-user|avatar|profile menu|logout|sign out/i.test(hay)) s -= 18;
  if (/^click "button"$/i.test(label.trim()) || /click "button"/i.test(label)) s -= 12;
  if (/\b(new pad|new well|create |add new)\b/i.test(hay)) s -= 8;
  if (/\bclose\b/i.test(label) && !/\b(dialog|modal)\b/i.test(opts.context ?? '')) s -= 4;
  if (/select list row|select row|open row/i.test(label)) s += 18;
  if (/\b(well|pad|project|workspace|dashboard|map)\b/i.test(hay) && /click/i.test(label)) s += 4;

  // Goal / URL keyword overlap with nearby card/heading context
  const tokens = intentTokens(opts.goals ?? [], opts.pageUrl ?? '');
  for (const tok of tokens) {
    if (tok.length >= 4 && hay.includes(tok)) s += 6;
  }

  return s;
}

/** Tokens from seed goals + App URL host/path (generic, not product-hardcoded). */
export function intentTokens(goals: string[], pageUrl: string): string[] {
  const out = new Set<string>();
  for (const g of goals) {
    for (const w of g.toLowerCase().split(/[^a-z0-9+]+/)) {
      if (w.length >= 4) out.add(w);
    }
  }
  try {
    const u = new URL(pageUrl);
    for (const w of `${u.hostname} ${u.pathname}`.toLowerCase().split(/[^a-z0-9+]+/)) {
      if (w.length >= 4 && !['www', 'com', 'https', 'http', 'login', 'auth', 'oauth'].includes(w)) {
        out.add(w);
      }
    }
  } catch {
    /* ignore */
  }
  return [...out];
}
