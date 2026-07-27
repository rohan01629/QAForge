import type { Page } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';

export type EvidenceBundle = {
  consoleErrors: string[];
  networkFailures: string[];
  screenshotsDir: string;
};

export class EvidenceCollector {
  readonly consoleErrors: string[] = [];
  readonly networkFailures: string[] = [];
  private screenshotCount = 0;
  readonly screenshotsDir: string;

  constructor(outDir: string) {
    this.screenshotsDir = path.join(outDir, 'screenshots');
    fs.mkdirSync(this.screenshotsDir, { recursive: true });
  }

  attach(page: Page): void {
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        this.consoleErrors.push(msg.text().slice(0, 500));
      }
    });
    page.on('pageerror', (err) => {
      this.consoleErrors.push(String(err.message || err).slice(0, 500));
    });
    page.on('requestfailed', (req) => {
      this.networkFailures.push(
        `${req.failure()?.errorText || 'failed'} ${req.method()} ${req.url()}`.slice(0, 500),
      );
    });
  }

  async capture(page: Page, step: number): Promise<string | undefined> {
    try {
      const file = path.join(this.screenshotsDir, `step-${String(step).padStart(3, '0')}.png`);
      await page.screenshot({ path: file, fullPage: false });
      this.screenshotCount += 1;
      return file;
    } catch {
      return undefined;
    }
  }

  getScreenshotCount(): number {
    return this.screenshotCount;
  }

  snapshot(): EvidenceBundle {
    return {
      consoleErrors: [...this.consoleErrors],
      networkFailures: [...this.networkFailures],
      screenshotsDir: this.screenshotsDir,
    };
  }
}
