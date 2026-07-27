import type { Page } from '@playwright/test';
import { ActionExecutor } from '../execution/action-executor';
import type { CandidateAction } from '../types';

export type GotoResult = {
  ok: boolean;
  error?: string;
  finalUrl: string;
};

export class NavigationEngine {
  constructor(private readonly executor = new ActionExecutor()) {}

  async goto(page: Page, url: string, attempts = 3): Promise<GotoResult> {
    let lastError = 'navigation_failed';
    const strategies: Array<'commit' | 'domcontentloaded' | 'load'> = [
      'commit',
      'domcontentloaded',
      'load',
    ];

    for (let i = 0; i < attempts; i++) {
      const waitUntil = strategies[Math.min(i, strategies.length - 1)];
      try {
        const response = await page.goto(url, {
          waitUntil,
          timeout: 45_000,
        });
        await page.waitForLoadState('domcontentloaded', { timeout: 15_000 }).catch(() => undefined);
        await this.waitForUi(page);

        const finalUrl = page.url();
        if (isChromeErrorUrl(finalUrl) || finalUrl === 'about:blank') {
          lastError = `browser_error_page (${finalUrl}) after waitUntil=${waitUntil}`;
          continue;
        }
        if (response && response.status() >= 500) {
          lastError = `http_${response.status()}`;
          continue;
        }
        return {
          ok: true,
          error: response && response.status() >= 400 ? `http_${response.status()}` : undefined,
          finalUrl,
        };
      } catch (err) {
        lastError = err instanceof Error ? err.message.slice(0, 400) : String(err);
        await page.waitForTimeout(500).catch(() => undefined);
      }
    }
    return { ok: false, error: lastError, finalUrl: page.url() };
  }

  /** Wait for SPA hydration — interactive controls or meaningful body text */
  async waitForUi(page: Page, timeoutMs = 25_000): Promise<void> {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const ready = await page
        .evaluate(() => {
          const interactive = document.querySelectorAll(
            'input:not([type=hidden]), button, a[href], textarea, select, [role="button"], [data-testid]',
          );
          let visible = 0;
          interactive.forEach((el) => {
            const r = (el as HTMLElement).getBoundingClientRect();
            const st = getComputedStyle(el as HTMLElement);
            if (
              r.width > 0 &&
              r.height > 0 &&
              st.visibility !== 'hidden' &&
              st.display !== 'none'
            ) {
              visible += 1;
            }
          });
          const text = (document.body?.innerText || '').trim().length;
          return { visible, text };
        })
        .catch(() => ({ visible: 0, text: 0 }));

      if (ready.visible >= 1 || ready.text > 40) {
        await page.waitForTimeout(400).catch(() => undefined);
        return;
      }
      await page.waitForTimeout(500).catch(() => undefined);
    }
    // Last resort soft wait
    await page.waitForLoadState('networkidle', { timeout: 8_000 }).catch(() => undefined);
  }

  async perform(
    page: Page,
    action: CandidateAction,
  ): Promise<{ ok: boolean; error?: string; urlBefore: string; urlAfter: string }> {
    const urlBefore = page.url();
    const result = await this.executor.execute(page, action);
    const urlAfter = page.url();
    return { ...result, urlBefore, urlAfter };
  }
}

function isChromeErrorUrl(url: string): boolean {
  return /chrome-error:|chromewebdata|about:neterror/i.test(url);
}
