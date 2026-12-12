import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { Db } from '../../src/db.js';
import { verifyPassword } from '../../src/auth/password.js';
import { prepareTestDb, resetDb } from '../helpers/db.js';
import { TEST_PASSWORD, cookieOf, createAuthApp, loginRequest, seedUser } from '../helpers/auth.js';

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)('/api/auth: me, logout, change-password', () => {
  let db: Db;
  let app: FastifyInstance;

  beforeAll(async () => {
    db = await prepareTestDb();
  });

  beforeEach(async () => {
    await resetDb(db);
    app = await createAuthApp(db);
  });

  afterEach(async () => {
    await app.close();
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  async function login(): Promise<string> {
    const res = await loginRequest(app, { login: 'ivan', password: TEST_PASSWORD });
    expect(res.statusCode).toBe(200);
    return cookieOf(res);
  }

  function changePassword(cookie: string | null, payload: Record<string, unknown>) {
    return app.inject({
      method: 'POST',
      url: '/api/auth/change-password',
      payload,
      headers: {
        'x-requested-with': 'XMLHttpRequest',
        ...(cookie ? { cookie } : {}),
      },
    });
  }

  it('GET /me без входа — 401, со входом — пользователь и модули', async () => {
    await seedUser(db);
    const anonymous = await app.inject({ method: 'GET', url: '/api/auth/me' });
    expect(anonymous.statusCode).toBe(401);

    const cookie = await login();
    const me = await app.inject({ method: 'GET', url: '/api/auth/me', headers: { cookie } });
    expect(me.statusCode).toBe(200);
    const body = me.json() as { user: { login: string }; modules: unknown[] };
    expect(body.user.login).toBe('ivan');
    expect(body.modules).toHaveLength(2);
  });

  it('POST /logout отзывает сессию и чистит cookie', async () => {
    await seedUser(db);
    const cookie = await login();
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: { 'x-requested-with': 'XMLHttpRequest', cookie },
    });
    expect(res.statusCode).toBe(204);
    const raw = res.headers['set-cookie'];
    const cleared = Array.isArray(raw) ? raw[0] : raw;
    expect(cleared).toContain('Max-Age=0');
    expect(await db.session.count()).toBe(0);

    const me = await app.inject({ method: 'GET', url: '/api/auth/me', headers: { cookie } });
    expect(me.statusCode).toBe(401);
  });

  it('меняет пароль, снимает mustChangePassword и отзывает другие сессии', async () => {
    const { userId } = await seedUser(db);
    const first = await login();
    const second = await login();

    const res = await changePassword(first, {
      currentPassword: TEST_PASSWORD,
      newPassword: 'NewStrong12!',
    });
    expect(res.statusCode).toBe(204);

    const stored = await db.user.findUniqueOrThrow({ where: { id: userId } });
    expect(stored.mustChangePassword).toBe(false);
    expect(await verifyPassword(stored.passwordHash, 'NewStrong12!')).toBe(true);
    expect(await verifyPassword(stored.passwordHash, TEST_PASSWORD)).toBe(false);

    const firstMe = await app.inject({ method: 'GET', url: '/api/auth/me', headers: { cookie: first } });
    const secondMe = await app.inject({ method: 'GET', url: '/api/auth/me', headers: { cookie: second } });
    expect(firstMe.statusCode).toBe(200);
    expect(secondMe.statusCode).toBe(401);

    expect((await loginRequest(app, { login: 'ivan', password: TEST_PASSWORD })).statusCode).toBe(401);
    expect((await loginRequest(app, { login: 'ivan', password: 'NewStrong12!' })).statusCode).toBe(200);

    const event = await db.auditEvent.findFirstOrThrow({ where: { action: 'change_password' } });
    expect(event.actorId).toBe(userId);
    expect(event.entityId).toBe(userId);
  });

  it('проверяет текущий пароль, отличие нового и политику', async () => {
    await seedUser(db);
    const cookie = await login();

    const wrongCurrent = await changePassword(cookie, {
      currentPassword: 'WrongPass1!',
      newPassword: 'NewStrong12!',
    });
    expect(wrongCurrent.statusCode).toBe(400);
    expect(wrongCurrent.json()).toMatchObject({ code: 'invalid_password' });

    const same = await changePassword(cookie, {
      currentPassword: TEST_PASSWORD,
      newPassword: TEST_PASSWORD,
    });
    expect(same.statusCode).toBe(400);
    expect(same.json()).toMatchObject({ code: 'password_same' });

    const weak = await changePassword(cookie, {
      currentPassword: TEST_PASSWORD,
      newPassword: 'weak',
    });
    expect(weak.statusCode).toBe(400);
    const body = weak.json() as { code: string; issues: unknown[] };
    expect(body.code).toBe('validation');
    expect(body.issues.length).toBeGreaterThanOrEqual(3);
  });

  it('change-password без входа — 401', async () => {
    const res = await changePassword(null, { currentPassword: 'x', newPassword: 'NewStrong12!' });
    expect(res.statusCode).toBe(401);
  });

  it('не позволяет подменить хеш через поле в теле', async () => {
    await seedUser(db);
    const cookie = await login();
    const res = await changePassword(cookie, {
      currentPassword: TEST_PASSWORD,
      newPassword: 'NewStrong12!',
      passwordHash: 'forged',
    });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ code: 'validation' });
    const stored = await db.user.findUniqueOrThrow({ where: { login: 'ivan' } });
    expect(await verifyPassword(stored.passwordHash, TEST_PASSWORD)).toBe(true);
  });

});
