import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright configuration.
 *
 * The e2e suite drives the real game in a real browser and is the strictest
 * acceptance gate: it also fails on any console error or failed network
 * request, which is how the "no asset load errors" rule is enforced.
 *
 * Requires a one-off `npm run test:e2e:install` to download Chromium.
 */
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 45_000,
  expect: { timeout: 8_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    viewport: { width: 1920, height: 1080 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium-desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1920, height: 1080 } },
    },
  ],
  webServer: {
    command: 'npm run preview',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
