import { defineConfig } from '@playwright/test';

const baseURL = process.env.BASE_URL || 'https://example.com';
const cdpPort = process.env.CDP_PORT;
const headed = process.env.HEADLESS === '0';

export default defineConfig({
  testDir: './tests',
  timeout: 180_000,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL,
    headless: !headed,
    launchOptions: {
      slowMo: headed ? 400 : 0,
      // Enables QAForge live browser streaming (CDP screencast → UI)
      args: cdpPort ? [`--remote-debugging-port=${cdpPort}`] : [],
    },
    trace: 'on-first-retry',
    video: headed ? 'on' : 'off',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
