import { test, expect } from '@playwright/test';
import * as path from 'node:path';
import { ExplorationOrchestrator } from '../src/orchestration/exploration-orchestrator';

const HARD_STOPS = new Set(['NavigationFailed', 'BlockedByProtection']);

test.describe('AI Website Exploration', () => {
  test.beforeEach(async ({ context }) => {
    await context.addInitScript(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
    });
  });

  test('explore primary journey', async ({ page }) => {
    const baseUrl = process.env.BASE_URL || 'https://example.com';
    const outDir =
      process.env.EXPLORE_OUT_DIR ||
      path.join(process.cwd(), 'test-results', 'explore');
    console.log(`[explore.spec] BASE_URL=${baseUrl}`);

    // Keep Live stream readable
    page.setDefaultTimeout(30_000);

    const orchestrator = new ExplorationOrchestrator();
    const report = await orchestrator.run(page, baseUrl, outDir);

    test.info().annotations.push({
      type: 'explore-summary',
      description: `${report.siteProfile.category} steps=${report.timeline.length} bugs=${report.bugs.length} stop=${report.stopReason}`,
    });

    expect(report.version).toBe(1);

    if (HARD_STOPS.has(report.stopReason)) {
      const detail =
        report.bugs[0]?.actual || report.bugs[0]?.title || report.stopReason;
      throw new Error(
        `Exploration could not start (${report.stopReason}): ${detail}. Tip: set App URL to "fixture:" for the built-in travel demo, or use https://demoqa.com / https://www.saucedemo.com.`,
      );
    }

    if (report.stopReason === 'no_candidates' && report.timeline.length === 0) {
      throw new Error(
        `Page loaded (${report.visitedPages[0] || report.baseUrl}) but no interactive elements were found (blank SPA / login wall). Provide credentials if the app requires login, or wait for the UI to render. Live showed a blank page with 0 actions.`,
      );
    }

    // Prefer actions, but login-only visits with a written report are acceptable
    if (report.timeline.length === 0 && report.visitedPages.length === 0) {
      expect(report.timeline.length).toBeGreaterThan(0);
    }
  });
});
