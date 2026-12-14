import { defineConfig, devices } from '@playwright/test';

const CI = process.env.CI === 'true';

const PRODUCTION_PORT = 4173;
const DEVELOPMENT_PORT = 5174;

export default defineConfig({
  testDir: './e2e',
  // Bun's test runner picks up *.test.ts and *.spec.ts, so E2E tests use their own suffix.
  testMatch: '**/*.e2e.ts',
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  reporter: CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    ...devices['Desktop Chrome'],
    locale: 'nb-NO',
    timezoneId: 'Europe/Oslo',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      // The production build, as it is deployed.
      name: 'production',
      use: { baseURL: `http://localhost:${PRODUCTION_PORT.toString(10)}` },
    },
    {
      // The development build, where Solid reports reactivity problems as console warnings.
      name: 'development',
      use: { baseURL: `http://localhost:${DEVELOPMENT_PORT.toString(10)}` },
    },
  ],
  webServer: [
    {
      command: `bun run build && bun run serve --port ${PRODUCTION_PORT.toString(10)} --strictPort`,
      url: `http://localhost:${PRODUCTION_PORT.toString(10)}`,
      reuseExistingServer: !CI,
    },
    {
      command: `bun run dev --port ${DEVELOPMENT_PORT.toString(10)} --strictPort`,
      url: `http://localhost:${DEVELOPMENT_PORT.toString(10)}`,
      reuseExistingServer: !CI,
    },
  ],
});
