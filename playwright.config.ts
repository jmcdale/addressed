import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.PORT ?? 4310);
const url = `http://localhost:${port}/addressed/`;

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env.CI,
  use: {
    ...devices['Desktop Chrome'],
    baseURL: url,
    trace: 'retain-on-failure',
    // Only the tests about working offline need the whole app stored, in every new browser.
    serviceWorkers: 'block',
  },
  webServer: {
    // Always test this checkout's own production build, never a server that is already running.
    command: 'npm run build && npm run preview',
    env: { PORT: String(port) },
    url,
    reuseExistingServer: false,
  },
});
