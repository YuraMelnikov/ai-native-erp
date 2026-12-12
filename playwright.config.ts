import { defineConfig } from '@playwright/test';

const databaseUrl = process.env.E2E_DATABASE_URL;
if (!databaseUrl) throw new Error('Задайте E2E_DATABASE_URL — отдельную базу с суффиксом _e2e');

const apiPort = Number(process.env.E2E_API_PORT ?? 3101);
const webPort = Number(process.env.E2E_WEB_PORT ?? 3100);

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: [['list']],
  use: {
    // Next dev разрешает HMR только для localhost; с 127.0.0.1 гидратация зависает.
    baseURL: `http://localhost:${webPort}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  globalSetup: './e2e/global-setup.ts',
  webServer: [
    {
      command: 'pnpm --filter @erp/api exec tsx --conditions=@erp/source src/server.ts',
      url: `http://127.0.0.1:${apiPort}/api/health`,
      timeout: 120_000,
      reuseExistingServer: false,
      env: {
        ...process.env,
        NODE_ENV: 'test',
        API_HOST: '127.0.0.1',
        API_PORT: String(apiPort),
        DATABASE_URL: databaseUrl,
      },
    },
    {
      command: `pnpm --filter @erp/web exec next dev --port ${webPort}`,
      url: `http://localhost:${webPort}/login`,
      timeout: 180_000,
      reuseExistingServer: false,
      env: {
        ...process.env,
        NODE_ENV: 'development',
        NEXT_TELEMETRY_DISABLED: '1',
        API_PROXY_URL: `http://127.0.0.1:${apiPort}`,
      },
    },
  ],
});
