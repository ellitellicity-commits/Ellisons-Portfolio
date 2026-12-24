import { defineConfig, devices } from '@playwright/test';

// Smoke tests run against the built site (npm run build first), served by scripts/serve.ts,
// which mocks the mail client. No test ever sends a real email or signs in anywhere.
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  // GitHub's machines have no graphics card and draw the 3D room in software: the same checks, with more patience
  expect: { timeout: process.env.CI ? 45_000 : 5_000 },
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'off',
    // a visitor's browser is silent until the first press, and the main menu waits for it: here it may play at once, so the menu
    // comes by itself; the tests that are about the first press hold the page to the rule themselves (tv-loading.spec.ts)
    launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] },
  },
  webServer: {
    command: 'npx tsx scripts/serve.ts',
    url: 'http://localhost:4173/',
    reuseExistingServer: false,
    env: { VERCEL_ENV: 'preview', PORT: '4173' },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] }, grepInvert: /@phone/ },
    { name: 'phone', use: { ...devices['Pixel 7'] }, grep: /@phone/ },
  ],
});
