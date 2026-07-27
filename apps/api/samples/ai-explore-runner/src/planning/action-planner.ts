import type { CandidateAction, SiteProfile } from '../types';
import { DomAnalyzer } from '../analysis/dom-analyzer';
import { FormInspector } from '../forms/form-inspector';
import { isLoginUrl } from '../navigation/state-manager';
import {
  ModalHelper,
  isChromeNoise,
  isCreateFlow,
} from '../navigation/modal-helper';
import { MARKETING_EXIT_CTA_RE, scoreCtaIntent } from './cta-intent';
import type { Page } from '@playwright/test';

const FORGOT_PASSWORD_RE =
  /forgot|reset\s*password|recover|can't sign in|cant sign in|unlock account/i;

export class ActionPlanner {
  constructor(
    private readonly dom = new DomAnalyzer(),
    private readonly forms = new FormInspector(),
    private readonly modals = new ModalHelper(),
  ) {}

  async planCandidates(
    page: Page,
    profile: SiteProfile,
    strategy = 'happy_path',
    goals: string[] = [],
  ): Promise<CandidateAction[]> {
    const hasCreds = Boolean(
      process.env.TEST_USERNAME?.trim() && process.env.TEST_PASSWORD,
    );
    const elements = await this.dom.collectInteractive(page);
    let candidates = this.dom.toCandidates(elements);
    const formActions = await this.forms.discoverFillable(page);

    if (strategy === 'happy_path' || strategy === 'mixed') {
      candidates = [...formActions.slice(0, 4), ...candidates];
    }

    if (strategy === 'negative' || strategy === 'mixed') {
      const negatives = formActions.slice(0, 2).map((a, i) => ({
        ...a,
        id: `neg-${i}-${a.id}`,
        value: '',
        rationale: `Negative: leave/clear "${a.locatorHint.name || 'field'}" and continue`,
        risk: 'medium' as const,
        module: 'negative',
      }));
      candidates = [...candidates, ...negatives];
    }

    // Happy path: skip forgot-password and sales/marketing exits
    if (strategy !== 'negative') {
      if (hasCreds) {
        candidates = candidates.filter((c) => !FORGOT_PASSWORD_RE.test(c.rationale));
      }
      candidates = candidates.filter(
        (c) =>
          c.module === 'negative' ||
          !MARKETING_EXIT_CTA_RE.test(`${c.rationale} ${c.context ?? ''}`),
      );
      // Defer profile/account chrome and create-flows until workspace is used
      candidates = candidates.filter((c) => {
        const blob = `${c.rationale} ${c.context ?? ''} ${c.locatorHint.testId ?? ''}`;
        if (isChromeNoise(blob)) return false;
        if (isCreateFlow(blob)) return false;
        return true;
      });
    }

    // Modal / list open → inject row selection at top priority
    if (strategy !== 'negative' && (await this.modals.hasOpenModal(page))) {
      const rows = await this.modals.rowCandidates(page);
      if (rows.length) {
        candidates = [...rows, ...candidates.filter((c) => !/\bclose\b/i.test(c.rationale))];
        console.log(`[explore] modal open — ${rows.length} row candidate(s) preferred`);
      }
    }

    // On login pages with creds, inject an explicit Sign in click (Azure B2C #next)
    if (hasCreds && isLoginUrl(page.url()) && strategy !== 'negative') {
      candidates.unshift({
        id: 'forced-sign-in',
        kind: 'click',
        rationale: 'Click Sign in',
        locatorHint: {
          strategy: 'css',
          css: 'button#next, #next, button[type="submit"], input[type="submit"]',
        },
        risk: 'low',
        module: 'auth',
      });
      candidates.unshift({
        id: 'forced-sign-in-role',
        kind: 'click',
        rationale: 'Click Sign in',
        locatorHint: {
          strategy: 'role',
          role: 'button',
          name: 'Sign in',
        },
        risk: 'low',
        module: 'auth',
      });
    }

    const mods = profile.modules.map((m) => m.toLowerCase());
    const pageUrl = page.url();
    const goalList = goals.length ? goals : profile.modules;
    candidates.sort(
      (a, b) =>
        score(b, mods, hasCreds, strategy, goalList, pageUrl) -
        score(a, mods, hasCreds, strategy, goalList, pageUrl),
    );
    return dedupe(candidates).slice(0, 40);
  }
}

function score(
  a: CandidateAction,
  mods: string[],
  hasCreds: boolean,
  strategy: string,
  goals: string[],
  pageUrl: string,
): number {
  const blob = `${a.rationale} ${a.context ?? ''}`.toLowerCase();
  let s = 0;
  for (const m of mods) {
    if (m.length > 2 && blob.includes(m.toLowerCase())) s += 2;
  }
  if (a.kind === 'fill') s += 1;
  if (a.module === 'select_row') s += 24;

  s += scoreCtaIntent({
    rationale: a.rationale,
    context: a.context,
    kind: a.kind,
    goals,
    pageUrl,
  });

  if (hasCreds && strategy !== 'negative') {
    if (/sign in|log in/.test(blob) && a.kind === 'click') s += 20;
    else if (/login|submit/i.test(blob) && a.kind === 'click') s += 14;
    if (FORGOT_PASSWORD_RE.test(blob)) s -= 20;
    if (/email|password|username|signInName/i.test(blob) && a.kind === 'fill') s += 6;
  }

  // Prefer search fields on dashboards
  if (/search/i.test(blob) && a.kind === 'fill') s += 5;

  return s;
}

function dedupe(actions: CandidateAction[]): CandidateAction[] {
  const seen = new Set<string>();
  const out: CandidateAction[] = [];
  for (const a of actions) {
    const key = `${a.kind}|${JSON.stringify(a.locatorHint)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(a);
  }
  return out;
}
