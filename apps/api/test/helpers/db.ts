import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createDb, type Db } from '../../src/db.js';

const API_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const PRISMA_BIN = fileURLToPath(new URL('../../node_modules/.bin/prisma', import.meta.url));

const migrationsByUrl = new Map<string, Promise<void>>();

/** URL берём из окружения, не из .env: тесты не должны случайно пойти в рабочую БД. */
export function requireTestDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error('Задайте TEST_DATABASE_URL (отдельная база *_test) для тестов с БД');
  return url;
}

function assertTestDatabaseUrl(url: string): void {
  const database = new URL(url).pathname.slice(1);
  if (!database.endsWith('_test')) {
    throw new Error(`Тестовая БД должна называться *_test, получено: ${database}`);
  }
}

function ensureMigrated(url: string): Promise<void> {
  let pending = migrationsByUrl.get(url);
  if (!pending) {
    pending = Promise.resolve().then(() => {
      execFileSync(PRISMA_BIN, ['migrate', 'deploy'], {
        cwd: API_ROOT,
        env: { ...process.env, DATABASE_URL: url },
        stdio: 'pipe',
      });
    });
    migrationsByUrl.set(url, pending);
  }
  return pending;
}

/** Миграции один раз на процесс, затем очистка таблиц. */
export async function prepareTestDb(url: string = requireTestDatabaseUrl()): Promise<Db> {
  assertTestDatabaseUrl(url);
  await ensureMigrated(url);
  const db = createDb(url);
  await resetDb(db);
  return db;
}

/** Очистка между тестами; порядок не важен из-за CASCADE. */
export async function resetDb(db: Db): Promise<void> {
  await db.$executeRaw`TRUNCATE TABLE "audit_events", "sessions", "login_attempts", "user_departments", "user_roles", "role_permissions", "users", "roles", "departments" RESTART IDENTITY CASCADE`;
}
