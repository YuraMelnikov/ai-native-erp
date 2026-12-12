import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../../src/app.js';
import type { Db } from '../../src/db.js';
import { prepareTestDb, resetDb } from '../helpers/db.js';
import { TEST_PASSWORD, cookieOf, loginRequest, seedUser, testConfig } from '../helpers/auth.js';

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

interface SessionBody {
  id: string;
  userAgent: string | null;
  remember: boolean;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
}

describe.skipIf(!TEST_DATABASE_URL)('/api/admin/users/:id/sessions', () => {
  let db: Db;
  let app: FastifyInstance;

  beforeAll(async () => {
    db = await prepareTestDb();
  });

  beforeEach(async () => {
    await resetDb(db);
    app = buildApp(testConfig, { db });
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

  it('отдаёт сессии без хеша токена, завершает все и пишет аудит', async () => {
    await seedUser(db, { login: 'admin', adminLevel: 'full', mustChangePassword: false });
    const { userId } = await seedUser(db, { login: 'worker', adminLevel: 'view', mustChangePassword: false });
    const cookie = await loginAs('admin');
    const workerCookie = await loginAs('worker');
    await loginAs('worker');

    const list = await app.inject({
      method: 'GET',
      url: `/api/admin/users/${userId}/sessions`,
      headers: { cookie },
    });
    expect(list.statusCode).toBe(200);
    const sessions = (list.json() as { sessions: SessionBody[] }).sessions;
    expect(sessions).toHaveLength(2);
    expect(sessions[0]).toHaveProperty('createdAt');
    expect(JSON.stringify(sessions)).not.toContain('tokenHash');

    const revoked = await app.inject({
      method: 'DELETE',
      url: `/api/admin/users/${userId}/sessions`,
      headers: { cookie, 'x-requested-with': 'XMLHttpRequest' },
    });
    expect(revoked.statusCode).toBe(204);
    expect(await db.session.count({ where: { userId } })).toBe(0);

    const me = await app.inject({ method: 'GET', url: '/api/auth/me', headers: { cookie: workerCookie } });
    expect(me.statusCode).toBe(401);

    const event = await db.auditEvent.findFirstOrThrow({ where: { action: 'revoke_sessions' } });
    expect(event.entityId).toBe(userId);
  });

  it('edit-админ видит сессии, но не завершает сессии full-админа', async () => {
    await seedUser(db, { login: 'editor', adminLevel: 'edit', mustChangePassword: false });
    const { userId: strongId } = await seedUser(db, {
      login: 'strong',
      adminLevel: 'full',
      mustChangePassword: false,
    });
    const cookie = await loginAs('editor');
    await loginAs('strong');

    const list = await app.inject({
      method: 'GET',
      url: `/api/admin/users/${strongId}/sessions`,
      headers: { cookie },
    });
    expect(list.statusCode).toBe(200);

    const revoked = await app.inject({
      method: 'DELETE',
      url: `/api/admin/users/${strongId}/sessions`,
      headers: { cookie, 'x-requested-with': 'XMLHttpRequest' },
    });
    expect(revoked.statusCode).toBe(403);
    expect(revoked.json()).toMatchObject({ code: 'forbidden_change' });
    expect(await db.session.count({ where: { userId: strongId } })).toBe(1);
  });

  it('не завершает сессии более сильного пользователя при reset-password', async () => {
    await seedUser(db, { login: 'editor', adminLevel: 'edit', mustChangePassword: false });
    const { userId: strongId } = await seedUser(db, {
      login: 'strong',
      adminLevel: 'full',
      mustChangePassword: false,
    });
    const cookie = await loginAs('editor');
    const res = await app.inject({
      method: 'POST',
      url: `/api/admin/users/${strongId}/reset-password`,
      headers: { cookie, 'x-requested-with': 'XMLHttpRequest' },
    });
    expect(res.statusCode).toBe(403);
    expect(res.json()).toMatchObject({ code: 'forbidden_change' });
  });

  it('404 для несуществующего пользователя и 400 для плохого id', async () => {
    await seedUser(db, { login: 'admin', adminLevel: 'full', mustChangePassword: false });
    const cookie = await loginAs('admin');
    const missing = await app.inject({
      method: 'GET',
      url: '/api/admin/users/00000000-0000-4000-8000-000000000001/sessions',
      headers: { cookie },
    });
    expect(missing.statusCode).toBe(404);

    const badId = await app.inject({
      method: 'GET',
      url: '/api/admin/users/not-a-uuid/sessions',
      headers: { cookie },
    });
    expect(badId.statusCode).toBe(400);
  });
});
