import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export default async function globalSetup(): Promise<void> {
  const databaseUrl = process.env.E2E_DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('Задайте E2E_DATABASE_URL — отдельную базу с суффиксом _e2e');
  }

  execFileSync(resolve(ROOT, 'apps/api/node_modules/.bin/prisma'), ['migrate', 'deploy'], {
    cwd: resolve(ROOT, 'apps/api'),
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: 'inherit',
  });

  execFileSync(
    resolve(ROOT, 'apps/api/node_modules/.bin/tsx'),
    ['--conditions=@erp/source', resolve(ROOT, 'e2e/prepare-db.ts')],
    {
      cwd: ROOT,
      env: {
        ...process.env,
        DATABASE_URL: databaseUrl,
        E2E_STATE_PATH: resolve(ROOT, 'test-results/e2e-state.json'),
      },
      stdio: 'inherit',
    },
  );
}
