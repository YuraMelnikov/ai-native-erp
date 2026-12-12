import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../../src/app.js';
import { requireAccess } from '../../src/access/require-access.js';
import type { Db } from '../../src/db.js';
import { prepareTestDb, resetDb } from '../helpers/db.js';
import { TEST_PASSWORD, cookieOf, loginRequest, seedUser, testConfig } from '../helpers/auth.js';

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)('requireAccess', () => {
  let db: Db;
  let app: FastifyInstance;

  beforeAll(async () => {
    db = await prepareTestDb();
  });

  beforeEach(async () => {
    await resetDb(db);
    app = buildApp(testConfig, { db });
    app.get('/api/_secure', { preHandler: requireAccess('admin', 'edit') }, async () => ({ ok: true }));
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  async function loginAs(login: string): Promise<string> {
    const res = await loginRequest(app, { login, password: TEST_PASSWORD });
    expect(res.statusCode).toBe(200);
    return cookieOf(res);
  }

  it('без входа — 401', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/_secure' });
    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({ code: 'unauthorized' });
  });

  it('уровень ниже требуемого — 403', async () => {
    await seedUser(db, { login: 'viewer', adminLevel: 'view', mustChangePassword: false });
    const cookie = await loginAs('viewer');
    const res = await app.inject({ method: 'GET', url: '/api/_secure', headers: { cookie } });
    expect(res.statusCode).toBe(403);
    expect(res.json()).toMatchObject({ code: 'forbidden' });
  });

  it('достаточный уровень — пускает', async () => {
    await seedUser(db, { login: 'editor', adminLevel: 'edit', mustChangePassword: false });
    const cookie = await loginAs('editor');
    const res = await app.inject({ method: 'GET', url: '/api/_secure', headers: { cookie } });
    expect(res.statusCode).toBe(200);
  });

  it('mustChangePassword закрывает всё, кроме смены пароля', async () => {
    await seedUser(db, { login: 'temp', adminLevel: 'full', mustChangePassword: true });
    const cookie = await loginAs('temp');
    const res = await app.inject({ method: 'GET', url: '/api/_secure', headers: { cookie } });
    expect(res.statusCode).toBe(403);
    expect(res.json()).toMatchObject({ code: 'must_change_password' });
  });
});
