import type { CandidateAction, SiteProfile } from '../types';
import { LlmClient } from './llm-client';
import { CATEGORY_GOALS } from '../analysis/category-heuristics';
import { scoreCtaIntent } from '../planning/cta-intent';

export class DecisionEngine {
  constructor(private readonly llm = new LlmClient()) {}

  async chooseNext(input: {
    profile: SiteProfile;
    goals: string[];
    candidates: CandidateAction[];
    step: number;
    maxSteps: number;
    visitedCount: number;
    allowCheckout: boolean;
    url: string;
  }): Promise<{ action: CandidateAction | null; stop: boolean; stopReason?: string }> {
    const ranked = this.heuristicRank(input.candidates, input.profile, input.goals, input.url);

    if (input.step >= input.maxSteps) {
      return { action: null, stop: true, stopReason: 'max_steps_reached' };
    }
    if (ranked.length === 0) {
      return { action: null, stop: true, stopReason: 'no_candidates' };
    }

    if (this.llm.isConfigured()) {
      try {
        const json = await this.llm.completeJson<{
          actionId?: string | null;
          stop?: boolean;
          stopReason?: string;
        }>(
          `Exploratory QA agent. JSON: {"actionId":"id|null","stop":false,"stopReason":""}
Rules: avoid pay/delete/transfer; allowCheckout=${input.allowCheckout}.
If credentials were provided and a Sign in / Log in button exists, prefer that over Forgot password.
Never choose Forgot password / reset password on happy-path login when signing in.
Prefer Continue / Open / Launch on product pickers; never Contact Sales / demo / buy.
When a dialog/table lists wells, pads, projects, or records: select a data row to enter the workspace — do not click Close, New, or the user profile menu first.
Goals:${JSON.stringify(input.goals)}
Category:${input.profile.category}
URL:${input.url}
Step:${input.step}/${input.maxSteps}
HasCreds:${Boolean(process.env.TEST_USERNAME && process.env.TEST_PASSWORD)}
Candidates:${JSON.stringify(
            ranked.slice(0, 20).map((c) => ({
              id: c.id,
              kind: c.kind,
              rationale: c.rationale,
              context: (c.context || '').slice(0, 120),
              risk: c.risk,
              module: c.module,
            })),
          )}`,
        );
        if (json?.stop) {
          return {
            action: null,
            stop: true,
            stopReason: json.stopReason || 'llm_stop',
          };
        }
        const chosen = ranked.find((c) => c.id === json?.actionId);
        if (chosen) return { action: chosen, stop: false };
      } catch {
        /* fallback */
      }
    }

    return { action: ranked[0], stop: false };
  }

  defaultGoals(profile: SiteProfile, seed?: string[]): string[] {
    if (seed?.length) return seed;
    return CATEGORY_GOALS[profile.category] ?? CATEGORY_GOALS.UNKNOWN;
  }

  private heuristicRank(
    candidates: CandidateAction[],
    profile: SiteProfile,
    goals: string[],
    pageUrl: string,
  ): CandidateAction[] {
    const goalText = goals.join(' ').toLowerCase();
    const moduleText = profile.modules.join(' ').toLowerCase();
    return [...candidates].sort((a, b) => {
      const score = (c: CandidateAction) => {
        let s = c.risk === 'low' ? 3 : c.risk === 'medium' ? 1 : -2;
        const blob = `${c.rationale} ${c.context ?? ''} ${c.module ?? ''}`.toLowerCase();
        if (goalText && goalText.split(/\s+/).some((w) => w.length > 3 && blob.includes(w))) {
          s += 4;
        }
        if (moduleText && moduleText.split(/\s+/).some((w) => w.length > 3 && blob.includes(w))) {
          s += 2;
        }
        if (c.kind === 'fill') s += 1;
        if (/hotel|flight|search|cart|course|login|sign/i.test(blob)) s += 2;

        s += scoreCtaIntent({
          rationale: c.rationale,
          context: c.context,
          kind: c.kind,
          goals,
          pageUrl,
        });

        const hasCreds = Boolean(process.env.TEST_USERNAME && process.env.TEST_PASSWORD);
        if (hasCreds) {
          if (/sign in|log in/.test(blob) && c.kind === 'click') s += 16;
          else if (/login|submit/i.test(blob) && c.kind === 'click') s += 10;
          if (/forgot|reset password|recover/i.test(blob)) s -= 25;
        }
        return s;
      };
      return score(b) - score(a);
    });
  }
}
