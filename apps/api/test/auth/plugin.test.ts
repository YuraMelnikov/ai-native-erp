import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import type { AppConfig } from '../../src/config.js';
import type { Db } from '../../src/db.js';
import { createSession, hashToken } from '../../src/auth/sessions.js';
import { prepareTestDb, resetDb } from '../helpers/db.js';

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

const config: AppConfig = {
  NODE_ENV: 'test',
  API_HOST: '127.0.0.1',
  API_PORT: 3001,
  LOG_LEVEL: 'info',
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
};

describe.skipIf(!TEST_DATABASE_URL)('плагин сессии', () => {
  let db: Db;
  let app: ReturnType<typeof buildApp>;

  beforeAll(async () => {
    db = await prepareTestDb();
    app = buildApp(config, { db });
    app.get('/api/_whoami', async (request) => ({ user: request.user }));
    await app.ready();
  });

  beforeEach(async () => {
    await resetDb(db);
  });

  afterAll(async () => {
    await app.close();
    await db.$disconnect();
  });

  async function seedSession(remember = false): Promise<{ token: string; userId: string }> {
    const user = await db.user.create({
      data: { login: 'ivan', fullName: 'Иван', passwordHash: 'hash' },
    });
    const { token } = await createSession(db, { userId: user.id, remember, userAgent: 'vitest' });
    return { token, userId: user.id };
  }

  it('без cookie пользователя нет', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/_whoami' });
    expect(res.json()).toEqual({ user: null });
  });

  it('по валидной cookie кладёт пользователя в request.user', async () => {
    const { token, userId } = await seedSession();
    const res = await app.inject({
      method: 'GET',
      url: '/api/_whoami',
      headers: { cookie: `erp_session=${token}` },
    });
    const body = res.json() as { user: { id: string; sessionId: string } | null };
    expect(body.user?.id).toBe(userId);
    expect(body.user?.sessionId).toBeTruthy();
    // Свежую сессию не трогаем — лишний Set-Cookie не нужен.
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('игнорирует мусорный токен', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/_whoami',
      headers: { cookie: 'erp_session=wrong' },
    });
    expect(res.json()).toEqual({ user: null });
  });

  it('продлевает сессию при запросе после паузы', async () => {
    const { token } = await seedSession();
    const session = await db.session.findUniqueOrThrow({ where: { tokenHash: hashToken(token) } });
    const stale = new Date(Date.now() - 10 * 60 * 1000);
    await db.session.update({ where: { id: session.id }, data: { lastSeenAt: stale } });

    const res = await app.inject({ method: 'GET', url: '/api/_whoami', headers: { cookie: `erp_session=${token}` } });
    const touched = await db.session.findUniqueOrThrow({ where: { id: session.id } });
    expect(touched.lastSeenAt.getTime()).toBeGreaterThan(stale.getTime());
    expect(touched.expiresAt.getTime()).toBeGreaterThan(session.expiresAt.getTime());

    const header = res.headers['set-cookie'];
    const raw = Array.isArray(header) ? header[0] : header;
    expect(raw).toContain(`erp_session=${token}`);
    const expires = /Expires=([^;]+)/.exec(raw ?? '')?.[1];
    expect(expires).toBeTruthy();
    // Expires в cookie — с точностью до секунды, поэтому сверяем с допуском.
    expect(Math.abs(new Date(expires ?? 0).getTime() - touched.expiresAt.getTime())).toBeLessThan(1000);
  });
});
