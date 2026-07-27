import type { Page } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { WebsiteAnalyzer } from '../analysis/website-analyzer';
import { ActionPlanner } from '../planning/action-planner';
import { ElementRanker } from '../planning/element-ranker';
import { NavigationEngine } from '../navigation/navigation-engine';
import { StateManager, isLoginUrl } from '../navigation/state-manager';
import { ModalHelper } from '../navigation/modal-helper';
import { EvidenceCollector } from '../evidence/evidence-collector';
import { PerfSampler } from '../evidence/perf-sampler';
import { BugDetector } from '../bugs/bug-detector';
import { BugReportBuilder } from '../bugs/bug-report-builder';
import { ExploreReportWriter } from '../reporting/explore-report-writer';
import { DecisionEngine } from '../ai/decision-engine';
import { isFixtureAlias, startFixtureServer } from '../fixture/fixture-server';
import { LoginHelper } from '../forms/login-helper';
import {
  AuthCaptchaHooks,
  PluginManager,
  visualRegressionPlugin,
  type ExplorePlugin,
} from '../plugins/plugin-manager';
import type { BugReport, ExploreReport, PerformedAction, SiteProfile } from '../types';

export type ExploreConfig = {
  maxSteps: number;
  maxDepth: number;
  seedGoals?: string[];
  allowCheckout: boolean;
  strategy: 'happy_path' | 'negative' | 'mixed';
  outDir: string;
};

function loadConfig(outDir: string): ExploreConfig {
  const goalsRaw = process.env.EXPLORE_GOALS || '';
  const seedGoals = goalsRaw
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);
  return {
    maxSteps: Number(process.env.EXPLORE_MAX_STEPS || 40),
    maxDepth: Number(process.env.EXPLORE_MAX_DEPTH || 5),
    seedGoals: seedGoals.length ? seedGoals : undefined,
    allowCheckout: process.env.EXPLORE_ALLOW_CHECKOUT === '1',
    strategy: (process.env.EXPLORE_STRATEGY as ExploreConfig['strategy']) || 'happy_path',
    outDir,
  };
}

export class ExplorationOrchestrator {
  private readonly analyzer = new WebsiteAnalyzer();
  private readonly planner = new ActionPlanner();
  private readonly ranker = new ElementRanker();
  private readonly nav = new NavigationEngine();
  private readonly state = new StateManager();
  private readonly bugs = new BugDetector();
  private readonly decision = new DecisionEngine();
  private readonly perf = new PerfSampler();
  private readonly authHooks = new AuthCaptchaHooks();
  private readonly plugins = new PluginManager();
  private readonly login = new LoginHelper();
  private readonly modals = new ModalHelper();

  constructor(private readonly pluginsExtra: ExplorePlugin[] = []) {
    this.plugins.register(visualRegressionPlugin);
    for (const p of pluginsExtra) this.plugins.register(p);
  }

  async run(page: Page, baseUrl: string, outDir?: string): Promise<ExploreReport> {
    const artifactRoot =
      outDir ||
      process.env.EXPLORE_OUT_DIR ||
      path.join(process.cwd(), 'test-results', 'explore');
    fs.mkdirSync(artifactRoot, { recursive: true });
    const config = loadConfig(artifactRoot);
    const evidence = new EvidenceCollector(artifactRoot);
    const reportWriter = new ExploreReportWriter(artifactRoot);
    const bugWriter = new BugReportBuilder(artifactRoot);

    evidence.attach(page);
    const startedAt = new Date().toISOString();
    const timeline: PerformedAction[] = [];
    const openBugs: BugReport[] = [];
    let stopReason = 'completed';
    let profile: SiteProfile = {
      category: 'UNKNOWN',
      modules: [],
      confidence: 0.2,
      url: baseUrl,
    };
    let goals: string[] = config.seedGoals ?? [];
    let formsFilled = 0;
    let targetUrl = baseUrl;
    let fixtureClose: (() => Promise<void>) | undefined;

    if (isFixtureAlias(baseUrl)) {
      const fixture = await startFixtureServer();
      targetUrl = fixture.baseUrl;
      fixtureClose = fixture.close;
      profile = {
        category: 'TRAVEL',
        modules: ['hotel', 'flight', 'search'],
        confidence: 0.95,
        url: targetUrl,
        title: 'Fixture Travel',
      };
      if (!goals.length) {
        goals = [
          'Search hotels for a city',
          'Open a hotel result',
          'Verify details page',
        ];
      }
    }

    console.log(`[explore] starting baseUrl=${targetUrl} maxSteps=${config.maxSteps}`);
    if (process.env.CDP_PORT) {
      await page.waitForTimeout(1200).catch(() => undefined);
    }

    try {
      const navResult = await this.nav.goto(page, targetUrl);
      if (
        !navResult.ok ||
        /chrome-error:|chromewebdata/i.test(navResult.finalUrl) ||
        navResult.finalUrl === 'about:blank'
      ) {
        const shot = await evidence.capture(page, 0);
        openBugs.push({
          id: `bug-nav-${Date.now()}`,
          title: `App URL unreachable: ${targetUrl}`,
          severity: 'S1',
          priority: 'P0',
          module: 'navigation',
          environment: targetUrl,
          preconditions: ['App URL must be reachable from the worker host'],
          steps: [`Navigate to ${targetUrl}`, `Observed URL: ${navResult.finalUrl}`],
          expected: 'Page loads successfully (HTTP 2xx/3xx)',
          actual: navResult.error || 'chrome-error page / navigation failed',
          screenshotPaths: shot ? [shot] : [],
          consoleLogs: evidence.consoleErrors.slice(0, 10),
          networkLogs: evidence.networkFailures.slice(0, 10),
          suggestedFix:
            'Bot-hardened sites (e.g. MakeMyTrip) often block automated Chromium. Use App URL "fixture:" for the built-in travel demo, or https://demoqa.com / https://www.saucedemo.com / your staging site.',
          timestamp: new Date().toISOString(),
        });
        const report = this.buildReport({
          baseUrl: targetUrl,
          profile: { ...profile, url: navResult.finalUrl || targetUrl },
          goals,
          stopReason: 'NavigationFailed',
          timeline,
          openBugs,
          formsFilled,
          evidence,
          startedAt,
          strategy: config.strategy,
        });
        reportWriter.write(report);
        bugWriter.writeAll(openBugs);
        console.log(
          `[explore] navigation failed: ${navResult.error} url=${navResult.finalUrl}`,
        );
        return report;
      }

      this.state.recordVisit(page.url());
      const pageLoadMs = await this.perf.samplePageLoad(page);
      if (profile.category === 'UNKNOWN') {
        profile = await this.analyzer.analyze(page);
      } else {
        profile = { ...profile, ...(await this.analyzer.analyze(page)), category: profile.category };
      }
      goals = this.decision.defaultGoals(profile, goals.length ? goals : config.seedGoals);
      console.log(
        `[explore] category=${profile.category} confidence=${profile.confidence.toFixed(2)} goals=${goals.join('; ')}`,
      );

      const title = await page.title().catch(() => '');
      const body = await page.locator('body').innerText().catch(() => '');
      const protection = this.bugs.detectProtection(title, body.slice(0, 2000));
      if (protection) {
        openBugs.push(protection);
        stopReason = 'BlockedByProtection';
      }

      const hasCreds = Boolean(process.env.TEST_USERNAME && process.env.TEST_PASSWORD);
      if (!protection) {
        const loginWall = this.bugs.detectLoginWall(body.slice(0, 2000), hasCreds);
        if (loginWall && (await this.authHooks.detectChallenge(page)) === 'auth') {
          openBugs.push(loginWall);
        }
      }

      if (hasCreds) {
        const loginResult = await this.login.signIn(page);
        console.log(`[explore] login helper → ${loginResult.detail}`);
        if (!isLoginUrl(page.url())) {
          profile = await this.analyzer.analyze(page);
          goals = this.decision.defaultGoals(profile, config.seedGoals);
          console.log(
            `[explore] post-login category=${profile.category} url=${page.url()}`,
          );
        }
      }

      let step = 0;
      let emptyStreak = 0;
      let sameUrlStreak = 0;
      let lastUrl = '';
      while (
        !protection &&
        stopReason !== 'BlockedByProtection' &&
        step < config.maxSteps &&
        this.state.depth < config.maxDepth + config.maxSteps
      ) {
        await this.nav.waitForUi(page, step === 0 ? 20_000 : 8_000);

        if ((await this.authHooks.detectChallenge(page)) === 'captcha') {
          const b = this.bugs.detectProtection(
            await page.title(),
            await page.locator('body').innerText().catch(() => ''),
          );
          if (b) openBugs.push(b);
          stopReason = 'BlockedByProtection';
          break;
        }

        // Still on login with creds? Force sign-in path before giving up.
        if (hasCreds && isLoginUrl(page.url()) && emptyStreak > 0) {
          console.log('[explore] still on login page — retrying credential sign-in');
          this.state.clearCurrentPage(page.url());
          const loginResult = await this.login.signIn(page);
          console.log(`[explore] login retry → ${loginResult.detail}`);
          if (!isLoginUrl(page.url())) {
            profile = await this.analyzer.analyze(page);
            goals = this.decision.defaultGoals(profile, config.seedGoals);
            emptyStreak = 0;
          }
        }

        // Same SPA URL for too long → dismiss modal thrash & rediscover controls
        const nowUrl = this.state.normalizeUrl(page.url());
        if (lastUrl && nowUrl === lastUrl) {
          sameUrlStreak += 1;
        } else {
          sameUrlStreak = 0;
          lastUrl = nowUrl;
        }
        if (sameUrlStreak > 0 && sameUrlStreak % 6 === 0) {
          console.log(
            `[explore] same-url streak=${sameUrlStreak} — modal dismiss + fingerprint refresh`,
          );
          if (await this.modals.hasOpenModal(page)) {
            // Prefer selecting a row before dismissing
            const rows = await this.modals.rowCandidates(page);
            if (rows.length) {
              const pick = rows[0];
              console.log(`[explore] stuck recovery — ${pick.rationale}`);
              await this.nav.perform(page, pick);
              this.state.markDone(pick, page.url());
              await this.nav.waitForUi(page, 8_000);
            } else {
              await this.modals.dismiss(page);
            }
          } else {
            await page.keyboard.press('Escape').catch(() => undefined);
            await page.mouse.wheel(0, 700).catch(() => undefined);
          }
          this.state.clearCurrentPage(page.url());
          profile = await this.analyzer.analyze(page);
          goals = this.decision.defaultGoals(profile, config.seedGoals);
        }

        let candidates = await this.planner.planCandidates(
          page,
          profile,
          config.strategy,
          goals,
        );
        candidates = this.ranker
          .rank(candidates)
          .filter((c) => !this.state.alreadyDid(c, page.url()));
        if (!config.allowCheckout) {
          candidates = candidates.filter(
            (c) => !/pay|checkout|place order|confirm order/i.test(c.rationale),
          );
        }

        const choice = await this.decision.chooseNext({
          profile,
          goals,
          candidates,
          step,
          maxSteps: config.maxSteps,
          visitedCount: this.state.visitedUrls.size,
          allowCheckout: config.allowCheckout,
          url: page.url(),
        });

        if (choice.stop || !choice.action) {
          emptyStreak += 1;
          console.log(
            `[explore] no candidates (streak=${emptyStreak}) url=${page.url()}`,
          );
          if (emptyStreak <= 5) {
            if (await this.modals.hasOpenModal(page)) {
              const rows = await this.modals.rowCandidates(page);
              if (rows.length && !this.state.alreadyDid(rows[0], page.url())) {
                choice.action = rows[0];
                choice.stop = false;
                emptyStreak = 0;
              } else {
                await this.modals.dismiss(page);
                this.state.clearCurrentPage(page.url());
              }
            }
            if (choice.stop || !choice.action) {
              await page.mouse.wheel(0, 900).catch(() => undefined);
              await page.waitForTimeout(800).catch(() => undefined);
              await this.nav.waitForUi(page, 6_000);
              this.state.clearCurrentPage(page.url());
              continue;
            }
          } else {
            stopReason = choice.stopReason || 'no_candidates';
            if (hasCreds && isLoginUrl(page.url())) {
              openBugs.push({
                id: `bug-login-${Date.now()}`,
                title: 'Stuck on login — could not enter the application',
                severity: 'S2',
                priority: 'P1',
                module: 'auth',
                environment: page.url(),
                preconditions: ['Valid TEST_USERNAME / TEST_PASSWORD'],
                steps: [
                  'Fill email/password',
                  'Click Sign in',
                  'Wait for redirect into the app',
                ],
                expected: 'Redirect past login into the application under test',
                actual:
                  'Still on login/B2C page after credential steps — exploration of the app could not start',
                screenshotPaths: [],
                consoleLogs: [],
                networkLogs: [],
                suggestedFix:
                  'Verify credentials, complete any MFA manually outside Explore, or use a staging URL that does not require B2C MFA.',
                timestamp: new Date().toISOString(),
              });
            }
            break;
          }
        }
        if (!choice.action) continue;
        emptyStreak = 0;

        const action = choice.action;
        console.log(`[explore] step=${step + 1} ${action.kind} — ${action.rationale}`);
        const t0 = Date.now();
        const urlBefore = page.url();
        const result = await this.nav.perform(page, action);
        this.state.markDone(action, urlBefore);
        if (action.kind === 'fill') formsFilled += 1;

        // After search fill, submit with Enter so results appear
        if (
          action.kind === 'fill' &&
          /search/i.test(`${action.rationale} ${action.locatorHint.name ?? ''}`)
        ) {
          await page.keyboard.press('Enter').catch(() => undefined);
          await this.nav.waitForUi(page, 6_000);
          console.log('[explore] pressed Enter after search fill');
        }

        // After filling credentials on a login page, always click Sign in next
        const filledPassword =
          action.kind === 'fill' &&
          /password|pass/i.test(
            `${action.rationale} ${action.locatorHint.css ?? ''} ${action.locatorHint.name ?? ''}`,
          );
        if (
          hasCreds &&
          isLoginUrl(page.url()) &&
          action.kind === 'fill' &&
          (filledPassword || formsFilled >= 2)
        ) {
          const clicked = await this.login.clickSignIn(page);
          console.log(
            `[explore] forced Sign in after credential fill → clicked=${clicked}`,
          );
          await page
            .waitForURL((u) => !isLoginUrl(u.toString()), { timeout: 30_000 })
            .catch(() => undefined);
          await this.nav.waitForUi(page, 15_000);
        } else if (
          isLoginUrl(urlBefore) &&
          action.kind === 'click' &&
          /sign in|log in|login|submit|next|continue/i.test(action.rationale)
        ) {
          if (isLoginUrl(page.url())) {
            await this.login.clickSignIn(page);
          }
          await page
            .waitForURL((u) => !isLoginUrl(u.toString()), { timeout: 25_000 })
            .catch(() => undefined);
          await this.nav.waitForUi(page, 15_000);
        } else if (
          action.kind === 'click' &&
          /continue|open|launch|enter app|select list row/i.test(action.rationale)
        ) {
          // Soft wait for SPA route / modal change — do not block 25s
          await page.waitForTimeout(1_200).catch(() => undefined);
          await this.nav.waitForUi(page, 10_000);
        } else if (result.urlAfter !== result.urlBefore) {
          await this.nav.waitForUi(page, 10_000);
        } else {
          await page.waitForTimeout(500).catch(() => undefined);
        }

        this.state.recordVisit(page.url());
        this.state.recordEdge(result.urlBefore, page.url(), action.rationale);

        if (!isLoginUrl(page.url()) && isLoginUrl(result.urlBefore)) {
          profile = await this.analyzer.analyze(page);
          goals = this.decision.defaultGoals(profile, config.seedGoals);
          console.log(
            `[explore] entered app category=${profile.category} goals=${goals.join('; ')}`,
          );
        }

        // Re-profile after product-picker Continue / major entry
        if (
          action.kind === 'click' &&
          /continue|launch|open app|select list row/i.test(action.rationale) &&
          !isLoginUrl(page.url())
        ) {
          profile = await this.analyzer.analyze(page);
          goals = this.decision.defaultGoals(profile, config.seedGoals);
        }

        const shot = await evidence.capture(page, step + 1);
        const performed: PerformedAction = {
          step: step + 1,
          action,
          urlBefore: result.urlBefore,
          urlAfter: page.url(),
          success: result.ok,
          error: result.error,
          screenshotPath: shot,
          durationMs: Date.now() - t0,
          timestamp: new Date().toISOString(),
        };
        timeline.push(performed);

        const failBug = this.bugs.fromFailedAction(performed);
        if (failBug) openBugs.push(failBug);
        const empty = await this.bugs.detectEmptyResults(page, action.module || 'journey');
        if (empty) openBugs.push(empty);

        const draft = this.buildReport({
          baseUrl: targetUrl,
          profile,
          goals,
          stopReason: 'in_progress',
          timeline,
          openBugs,
          formsFilled,
          evidence,
          startedAt,
          pageLoadMs,
          strategy: config.strategy,
        });
        reportWriter.checkpoint(draft);
        await this.plugins.runAfterStep({ page, report: draft, bugs: openBugs });
        step += 1;
      }

      if (stopReason === 'completed' && step >= config.maxSteps) {
        stopReason = 'max_steps_reached';
      }

      const broken = await this.bugs.detectBrokenImages(page);
      if (broken) openBugs.push(broken);
      openBugs.push(...(await this.bugs.detectA11yBasics(page)));
      const consoleBug = this.bugs.fromConsoleErrors(evidence.consoleErrors);
      if (consoleBug) openBugs.push(consoleBug);

      if (config.strategy !== 'negative' && profile.modules.length > 1 && step < config.maxSteps) {
        console.log(
          `[explore] multi-journey hint modules=${profile.modules.slice(0, 3).join(',')}`,
        );
      }

      const report = this.buildReport({
        baseUrl: targetUrl,
        profile,
        goals,
        stopReason,
        timeline,
        openBugs,
        formsFilled,
        evidence,
        startedAt,
        pageLoadMs,
        strategy: config.strategy,
      });
      reportWriter.write(report);
      bugWriter.writeAll(openBugs);
      await this.plugins.runOnComplete({ page, report, bugs: openBugs });
      console.log(
        `[explore] done stop=${stopReason} steps=${timeline.length} bugs=${openBugs.length}`,
      );
      return report;
    } finally {
      if (fixtureClose) await fixtureClose().catch(() => undefined);
    }
  }

  private buildReport(input: {
    baseUrl: string;
    profile: SiteProfile;
    goals: string[];
    stopReason: string;
    timeline: PerformedAction[];
    openBugs: BugReport[];
    formsFilled: number;
    evidence: EvidenceCollector;
    startedAt: string;
    pageLoadMs?: number;
    strategy: string;
  }): ExploreReport {
    return {
      version: 1,
      mode: 'explore',
      baseUrl: input.baseUrl,
      siteProfile: input.profile,
      goals: input.goals,
      stopReason: input.stopReason,
      timeline: input.timeline,
      visitedPages: this.state.visitedList(),
      pageGraph: [...this.state.pageGraph],
      bugs: input.openBugs,
      coverage: {
        modulesTouched: [
          ...new Set(
            input.timeline.map((t) => t.action.module).filter(Boolean) as string[],
          ),
        ],
        actionsPerformed: input.timeline.length,
        formsFilled: input.formsFilled,
        screenshots: input.evidence.getScreenshotCount(),
      },
      performance: { pageLoadMs: input.pageLoadMs },
      startedAt: input.startedAt,
      completedAt: new Date().toISOString(),
      strategy: input.strategy,
    };
  }

}
