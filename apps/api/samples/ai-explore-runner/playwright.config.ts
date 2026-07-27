import { defineConfig } from '@playwright/test';

const baseURL = process.env.BASE_URL || 'https://example.com';
const cdpPort = process.env.CDP_PORT;
const headed = process.env.HEADLESS === '0';
const runFixture = process.env.EXPLORE_FIXTURE === '1';

export default defineConfig({
  testDir: './tests',
  testMatch: runFixture ? /fixture-explore\.spec\.ts/ : /explore\.spec\.ts/,
  timeout: 300_000,
  retries: 0,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL,
    headless: !headed,
    ignoreHTTPSErrors: true,
    navigationTimeout: 60_000,
    actionTimeout: 15_000,
    viewport: { width: 1366, height: 768 },
    locale: 'en-US',
    timezoneId: 'Asia/Kolkata',
    colorScheme: 'light',
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    extraHTTPHeaders: {
      'Accept-Language': 'en-US,en;q=0.9',
      Accept:
        'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
    },
    launchOptions: {
      args: [
        ...(cdpPort ? [`--remote-debugging-port=${cdpPort}`] : []),
        '--disable-blink-features=AutomationControlled',
        '--disable-http2',
        '--disable-features=IsolateOrigins,site-per-process',
        '--no-default-browser-check',
        '--no-first-run',
      ],
    },
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'off',
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
