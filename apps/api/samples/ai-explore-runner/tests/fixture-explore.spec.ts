import { test } from '@playwright/test';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ExplorationOrchestrator } from '../src/orchestration/exploration-orchestrator';

/**
 * CI-friendly explore against in-repo static fixture (no MakeMyTrip).
 * Enabled when EXPLORE_FIXTURE=1 or BASE_URL points at the fixture.
 */
test.describe('AI Explore fixture site', () => {
  test('explores travel fixture happy path', async ({ page }) => {
    test.skip(
      process.env.EXPLORE_FIXTURE !== '1' && !process.env.BASE_URL?.includes('explore-fixture'),
      'Set EXPLORE_FIXTURE=1 to run fixture explore e2e',
    );

    const fixtureIndex = path.resolve(
      __dirname,
      '../../explore-fixture-site/index.html',
    );
    const baseUrl =
      process.env.BASE_URL && process.env.BASE_URL.includes('explore-fixture')
        ? process.env.BASE_URL
        : pathToFileURL(fixtureIndex).href;

    process.env.EXPLORE_MAX_STEPS = process.env.EXPLORE_MAX_STEPS || '12';
    process.env.EXPLORE_ALLOW_CHECKOUT = '0';

    const outDir = path.join(process.cwd(), 'test-results', 'explore-fixture');
    const orchestrator = new ExplorationOrchestrator();
    const report = await orchestrator.run(page, baseUrl, outDir);

    test.expect(report.timeline.length).toBeGreaterThan(0);
    test.expect(report.coverage.screenshots).toBeGreaterThan(0);
    test.expect(report.siteProfile.category).toBeTruthy();
  });
});
