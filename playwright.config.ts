import { defineConfig, devices } from '@playwright/test';

// Smoke tests run against the built site (npm run build first), served by scripts/serve.ts,
// which mocks the mail client. No test ever sends a real email or signs in anywhere.
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4173', trace: 'off' },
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
