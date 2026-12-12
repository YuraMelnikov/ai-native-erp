import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { bootstrapAdmin } from '../apps/api/src/bootstrap.js';
import { createDb } from '../apps/api/src/db.js';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('Не задан DATABASE_URL для e2e');
if (!new URL(url).pathname.endsWith('_e2e')) {
  throw new Error('E2E должен использовать отдельную базу с суффиксом _e2e');
}

const db = createDb(url);
try {
  await db.$executeRaw`TRUNCATE TABLE "audit_events", "sessions", "login_attempts", "user_departments", "user_roles", "role_permissions", "users", "roles", "departments" RESTART IDENTITY CASCADE`;
  const result = await bootstrapAdmin(db, { login: 'e2e-admin', fullName: 'E2E Администратор', apply: true });
  if (result.status !== 'created') throw new Error(`Bootstrap не создал администратора: ${result.status}`);

  const statePath = resolve(process.env.E2E_STATE_PATH ?? 'test-results/e2e-state.json');
  mkdirSync(dirname(statePath), { recursive: true });
  writeFileSync(
    statePath,
    JSON.stringify({ adminLogin: 'e2e-admin', adminTempPassword: result.temporaryPassword }),
    'utf8',
  );
  console.log('E2E: администратор создан');
} finally {
  await db.$disconnect();
}
