import type { Page } from '@playwright/test';

/** MVP: navigation timing only */
export class PerfSampler {
  async samplePageLoad(page: Page): Promise<number | undefined> {
    try {
      return await page.evaluate(() => {
        const nav = performance.getEntriesByType('navigation')[0] as
          | PerformanceNavigationTiming
          | undefined;
        return nav ? Math.round(nav.loadEventEnd - nav.startTime) : undefined;
      });
    } catch {
      return undefined;
    }
  }
}
