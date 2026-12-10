import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests (npm run test:e2e): Chromium drives the built page served by the real Express server,
 * on port 3102 (so it doesn't clash with a running npm start), with predicted replies on and no AI key, so every reply comes from the written data.
 * Files are named *.e2e.js so Vitest doesn't pick them up.
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.js',
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: 'http://localhost:3102', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    // node server.js, not npm start: that would load server/.env and its AI keys.
    command: 'node ../server/server.js',
    url: 'http://localhost:3102/api/health',
    env: { PORT: '3102', USE_PREDICTED_REPLIES: 'true', LLM_API_KEY: '', GEMINI_API_KEY: '' },
    reuseExistingServer: false,
  },
});
