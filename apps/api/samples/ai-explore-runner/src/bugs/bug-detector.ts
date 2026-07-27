import type { Page } from '@playwright/test';
import type { BugReport, PerformedAction } from '../types';

const CAPTCHA_RE =
  /captcha|recaptcha|hcaptcha|cloudflare|access denied|bot detection|verify you are human/i;
const LOGIN_WALL_RE = /sign in|log in|login|password|authenticate/i;

export class BugDetector {
  detectProtection(pageTitle: string, bodySnippet: string): BugReport | null {
    const hay = `${pageTitle}\n${bodySnippet}`;
    if (CAPTCHA_RE.test(hay)) {
      return this.build({
        title: 'Blocked by bot protection / CAPTCHA',
        severity: 'S2',
        priority: 'P1',
        module: 'protection',
        expected: 'Site is reachable for authorized exploratory testing',
        actual: 'Challenge or bot wall detected — exploration stopped',
        steps: ['Navigate to target URL', 'Observe challenge page'],
      });
    }
    return null;
  }

  detectLoginWall(bodySnippet: string, hasCreds: boolean): BugReport | null {
    if (hasCreds) return null;
    if (LOGIN_WALL_RE.test(bodySnippet) && /password/i.test(bodySnippet)) {
      return this.build({
        title: 'Login wall without credentials',
        severity: 'S3',
        priority: 'P2',
        module: 'auth',
        expected: 'Explore public flows or provide TEST_USERNAME/TEST_PASSWORD',
        actual: 'Login form detected and no credentials were provided',
        steps: ['Open app URL', 'Detect login form'],
      });
    }
    return null;
  }

  fromFailedAction(action: PerformedAction): BugReport | null {
    if (action.success) return null;
    if (action.error === 'blocked_destructive_action') return null;
    return this.build({
      title: `Action failed: ${action.action.rationale}`,
      severity: 'S3',
      priority: 'P2',
      module: action.action.module || 'actions',
      expected: `Action "${action.action.kind}" succeeds`,
      actual: action.error || 'unknown error',
      steps: [
        `At ${action.urlBefore}`,
        `${action.action.kind}: ${action.action.rationale}`,
      ],
      screenshotPaths: action.screenshotPath ? [action.screenshotPath] : [],
    });
  }

  async detectEmptyResults(page: Page, module: string): Promise<BugReport | null> {
    const text = await page.locator('body').innerText().catch(() => '');
    if (/no results|0 results|nothing found|no hotels found|no flights found/i.test(text)) {
      return this.build({
        title: 'Empty results after search/navigation',
        severity: 'S3',
        priority: 'P2',
        module,
        expected: 'Results list is non-empty for a valid happy-path query',
        actual: 'Empty-results messaging detected',
        steps: ['Perform primary search/navigation', 'Inspect results region'],
      });
    }
    return null;
  }

  async detectBrokenImages(page: Page): Promise<BugReport | null> {
    const broken = await page.evaluate(() => {
      const imgs = Array.from(document.images);
      return imgs.filter((img) => !img.complete || img.naturalWidth === 0).length;
    });
    if (broken >= 3) {
      return this.build({
        title: `Broken images detected (${broken})`,
        severity: 'S4',
        priority: 'P3',
        module: 'ui',
        expected: 'Images load successfully',
        actual: `${broken} image(s) failed to load`,
        steps: ['Load page', 'Inspect img naturalWidth'],
      });
    }
    return null;
  }

  async detectA11yBasics(page: Page): Promise<BugReport[]> {
    const findings = await page.evaluate(() => {
      const missingAlt = Array.from(document.querySelectorAll('img:not([alt])')).length;
      const unlabeled = Array.from(
        document.querySelectorAll('input:not([type=hidden]), textarea, select'),
      ).filter((el) => {
        const id = (el as HTMLElement).id;
        const aria = el.getAttribute('aria-label');
        const labelled = id && document.querySelector(`label[for="${id}"]`);
        return !aria && !labelled;
      }).length;
      return { missingAlt, unlabeled };
    });
    const bugs: BugReport[] = [];
    if (findings.missingAlt >= 5) {
      bugs.push(
        this.build({
          title: `Missing image alt attributes (${findings.missingAlt})`,
          severity: 'S4',
          priority: 'P3',
          module: 'a11y',
          expected: 'Images have alt text',
          actual: `${findings.missingAlt} images missing alt`,
          steps: ['Scan page images'],
        }),
      );
    }
    if (findings.unlabeled >= 3) {
      bugs.push(
        this.build({
          title: `Unlabeled form controls (${findings.unlabeled})`,
          severity: 'S3',
          priority: 'P2',
          module: 'a11y',
          expected: 'Inputs have associated labels or aria-label',
          actual: `${findings.unlabeled} controls lack labels`,
          steps: ['Scan form controls'],
        }),
      );
    }
    return bugs;
  }

  fromConsoleErrors(errors: string[]): BugReport | null {
    if (errors.length === 0) return null;
    return this.build({
      title: `JavaScript console errors (${errors.length})`,
      severity: errors.length > 5 ? 'S2' : 'S3',
      priority: errors.length > 5 ? 'P1' : 'P2',
      module: 'runtime',
      expected: 'No console errors during exploration',
      actual: errors.slice(0, 5).join(' | '),
      steps: ['Explore primary journey', 'Collect console errors'],
      consoleLogs: errors.slice(0, 20),
    });
  }

  private build(partial: {
    title: string;
    severity: BugReport['severity'];
    priority: BugReport['priority'];
    module: string;
    expected: string;
    actual: string;
    steps: string[];
    screenshotPaths?: string[];
    consoleLogs?: string[];
  }): BugReport {
    return {
      id: `bug-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      title: partial.title,
      severity: partial.severity,
      priority: partial.priority,
      module: partial.module,
      environment: process.env.BASE_URL || 'unknown',
      preconditions: ['App URL reachable'],
      steps: partial.steps,
      expected: partial.expected,
      actual: partial.actual,
      screenshotPaths: partial.screenshotPaths ?? [],
      consoleLogs: partial.consoleLogs ?? [],
      networkLogs: [],
      timestamp: new Date().toISOString(),
    };
  }
}
