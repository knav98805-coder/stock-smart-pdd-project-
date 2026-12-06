import { defineConfig, devices } from '@playwright/test';

// Safety guard: prevent authenticated E2E tests from accidentally targeting production Supabase
if (process.env.E2E_TEST_EMAIL && process.env.ALLOW_PRODUCTION_E2E !== 'true') {
  const stagingUrl = process.env.STAGING_SUPABASE_URL || '';
  const viteUrl = process.env.VITE_SUPABASE_URL || '';
  if (!stagingUrl || !viteUrl || viteUrl !== stagingUrl || viteUrl.includes('dsshzxopmfxzzihhiopi')) {
    throw new Error(
      '[StockSmart Playwright Guard] Authenticated E2E tests require STAGING_SUPABASE_URL === VITE_SUPABASE_URL and must not target production.'
    );
  }
}

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    timeout: 120 * 1000,
  },
});
