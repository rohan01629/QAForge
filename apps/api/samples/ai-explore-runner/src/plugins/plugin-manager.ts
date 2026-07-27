import type { Page } from '@playwright/test';
import type { BugReport, ExploreReport } from '../types';

export type ExplorePluginContext = {
  page: Page;
  report: ExploreReport;
  bugs: BugReport[];
};

export type ExplorePlugin = {
  name: string;
  afterStep?: (ctx: ExplorePluginContext) => Promise<void>;
  onComplete?: (ctx: ExplorePluginContext) => Promise<void>;
};

/** Registry for Phase-3 plugins (visual, a11y, security, etc.) */
export class PluginManager {
  private readonly plugins: ExplorePlugin[] = [];

  register(plugin: ExplorePlugin): void {
    this.plugins.push(plugin);
  }

  list(): string[] {
    return this.plugins.map((p) => p.name);
  }

  async runAfterStep(ctx: ExplorePluginContext): Promise<void> {
    for (const p of this.plugins) {
      if (p.afterStep) await p.afterStep(ctx).catch(() => undefined);
    }
  }

  async runOnComplete(ctx: ExplorePluginContext): Promise<void> {
    for (const p of this.plugins) {
      if (p.onComplete) await p.onComplete(ctx).catch(() => undefined);
    }
  }
}

/** Phase-3 stub: visual regression hook (no external baseline yet) */
export const visualRegressionPlugin: ExplorePlugin = {
  name: 'visual-regression',
  afterStep: async (ctx) => {
    const box = await ctx.page.locator('body').boundingBox().catch(() => null);
    if (!box) {
      ctx.bugs.push({
        id: `bug-visual-${Date.now()}`,
        title: 'Visual plugin: body not measurable',
        severity: 'S4',
        priority: 'P3',
        module: 'visual',
        environment: process.env.BASE_URL || 'unknown',
        preconditions: [],
        steps: ['Measure body bounding box'],
        expected: 'Body has layout box',
        actual: 'No bounding box',
        screenshotPaths: [],
        consoleLogs: [],
        networkLogs: [],
        timestamp: new Date().toISOString(),
      });
    }
  },
};

/** Phase-3 stub: security scan placeholder (headers only) */
export const securityHeadersPlugin: ExplorePlugin = {
  name: 'security-headers',
  onComplete: async (ctx) => {
    const res = await ctx.page.goto(ctx.page.url(), { waitUntil: 'domcontentloaded' }).catch(() => null);
    const headers = res?.headers() ?? {};
    if (!headers['content-security-policy'] && !headers['x-frame-options']) {
      ctx.bugs.push({
        id: `bug-sec-${Date.now()}`,
        title: 'Missing common security headers (CSP / X-Frame-Options)',
        severity: 'S4',
        priority: 'P3',
        module: 'security',
        environment: process.env.BASE_URL || 'unknown',
        preconditions: [],
        steps: ['Inspect response headers'],
        expected: 'CSP or X-Frame-Options present',
        actual: 'Neither header observed',
        screenshotPaths: [],
        consoleLogs: [],
        networkLogs: [],
        timestamp: new Date().toISOString(),
      });
    }
  },
};

/** Stub: self-healing locator retries (Phase 3) */
export class SelfHealingLocator {
  async tryFallbacks(
    page: Page,
    attempts: Array<() => Promise<void>>,
  ): Promise<{ ok: boolean; usedIndex: number }> {
    for (let i = 0; i < attempts.length; i++) {
      try {
        await attempts[i]();
        return { ok: true, usedIndex: i };
      } catch {
        /* try next */
      }
    }
    return { ok: false, usedIndex: -1 };
  }
}

/** Stub: auth / CAPTCHA hooks — detect only, never bypass */
export class AuthCaptchaHooks {
  async detectChallenge(page: Page): Promise<'none' | 'captcha' | 'auth'> {
    const text = await page.locator('body').innerText().catch(() => '');
    if (/captcha|recaptcha|hcaptcha|verify you are human/i.test(text)) return 'captcha';
    if (/password/i.test(text) && /sign in|log in|login/i.test(text)) return 'auth';
    return 'none';
  }
}
