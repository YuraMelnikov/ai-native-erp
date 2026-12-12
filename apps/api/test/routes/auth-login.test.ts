import { hash } from '@node-rs/argon2';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../../src/db.js';
import { needsRehash } from '../../src/auth/password.js';
import { prepareTestDb, resetDb } from '../helpers/db.js';
import { TEST_PASSWORD, cookieOf, createAuthApp, loginRequest, seedUser } from '../helpers/auth.js';
import type { FastifyInstance } from 'fastify';

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)('POST /api/auth/login', () => {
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

  it('пускает по логину и паролю, ставит cookie и модули', async () => {
    const { userId } = await seedUser(db);
    const res = await loginRequest(app, { login: '  IVAN ', password: TEST_PASSWORD });

    expect(res.statusCode).toBe(200);
    const body = res.json() as {
      user: { id: string; login: string; mustChangePassword: boolean };
      modules: Array<{ key: string; title: string; level: string }>;
    };
    expect(body.user).toMatchObject({ id: userId, login: 'ivan', mustChangePassword: true });
    expect(body.modules).toContainEqual({ key: 'admin', title: 'Администрирование', level: 'full' });

    const raw = res.headers['set-cookie'];
    const cookie = Array.isArray(raw) ? raw[0] : raw;
    expect(cookie).toContain('erp_session=');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');

    const stored = await db.user.findUniqueOrThrow({ where: { id: userId } });
    expect(stored.lastLoginAt).not.toBeNull();
    expect(await db.session.count()).toBe(1);
    expect(cookieOf(res)).toBeTruthy();
  });

  it('на неверный пароль, несуществующий логин и неактивного пользователя отвечает одинаково', async () => {
    await seedUser(db);
    await seedUser(db, { login: 'inactive', isActive: false });

    const wrong = await loginRequest(app, { login: 'ivan', password: 'WrongPass1!' });
    const missing = await loginRequest(app, { login: 'nobody', password: 'WrongPass1!' });
    const inactive = await loginRequest(app, { login: 'inactive', password: TEST_PASSWORD });

    for (const res of [wrong, missing, inactive]) {
      expect(res.statusCode).toBe(401);
      expect(res.json()).toEqual({ code: 'invalid_credentials', message: 'Неверный логин или пароль' });
    }
    expect(await db.loginAttempt.count({ where: { success: false } })).toBe(3);
  });

  it('после 5 неудач блокирует вход даже с верным паролем', async () => {
    await seedUser(db);
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const res = await loginRequest(app, { login: 'ivan', password: 'WrongPass1!' });
      expect(res.statusCode).toBe(401);
    }

    const blocked = await loginRequest(app, { login: 'ivan', password: TEST_PASSWORD });
    expect(blocked.statusCode).toBe(429);
    expect(blocked.json()).toMatchObject({ code: 'login_locked' });
    expect(await db.session.count()).toBe(0);
  });

  it('пересчитывает ослабленный хеш при входе', async () => {
    const weak = await hash(TEST_PASSWORD, { memoryCost: 8192, timeCost: 1, parallelism: 1 });
    const { userId } = await seedUser(db, { passwordHash: weak });

    const res = await loginRequest(app, { login: 'ivan', password: TEST_PASSWORD });
    expect(res.statusCode).toBe(200);

    const stored = await db.user.findUniqueOrThrow({ where: { id: userId } });
    expect(needsRehash(stored.passwordHash)).toBe(false);
  });

  it('требует CSRF-заголовок и отвергает лишние поля', async () => {
    const withoutHeader = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { login: 'ivan', password: TEST_PASSWORD },
    });
    expect(withoutHeader.statusCode).toBe(403);

    const extra = await loginRequest(app, { login: 'ivan', password: TEST_PASSWORD, isAdmin: true });
    expect(extra.statusCode).toBe(400);
    expect(extra.json()).toMatchObject({ code: 'validation' });
  });
});
