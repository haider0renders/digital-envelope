import { defineConfig, devices } from '@playwright/test';

// Smoke tests run against an already-running dev server by default
// (http://127.0.0.1:5173). In CI, set PW_BASE_URL or let Playwright start it.
const baseURL = process.env.PW_BASE_URL || 'http://127.0.0.1:5173';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'en-US',
  },
  projects: [
    {
      name: 'mobile-chrome',
      use: {
        ...devices['Pixel 5'],
        launchOptions: {
          // Prefer the system Chrome when Playwright's bundled browser is
          // incomplete; fall back to the bundled Chromium otherwise.
          ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}),
        },
      },
    },
  ],
});
