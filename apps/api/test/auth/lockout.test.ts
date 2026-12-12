import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../../src/db.js';
import {
  IP_RATE_LIMIT_MAX,
  LOCKOUT_MAX_FAILURES,
  LOGIN_ATTEMPTS_RETENTION_MS,
  createIpRateLimiter,
  pruneLoginAttempts,
} from '../../src/auth/lockout.js';
import { prepareTestDb, resetDb } from '../helpers/db.js';

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const START = new Date('2026-12-12T12:00:00.000Z');

describe('лимиты входа', () => {
  it('экспортирует лимиты из ТЗ', () => {
    expect(LOCKOUT_MAX_FAILURES).toBe(5);
    expect(IP_RATE_LIMIT_MAX).toBeGreaterThan(LOCKOUT_MAX_FAILURES);
  });
});

describe.skipIf(!TEST_DATABASE_URL)('rate limit и ретеншн login_attempts', () => {
  let db: Db;

  beforeAll(async () => {
    db = await prepareTestDb();
  });

  beforeEach(async () => {
    await resetDb(db);
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  function attempt(ip: string, createdAt: Date, login = 'ivan'): Promise<unknown> {
    return db.loginAttempt.create({ data: { login, ip, success: false, createdAt } });
  }

  it('IP-лимит считает попытки по БД и не сбрасывается новым лимитером', async () => {
    await attempt('1.1.1.1', START);
    const limiter = createIpRateLimiter(db, 2, 1000);
    expect(await limiter.checkAndHit('1.1.1.1', new Date(START.getTime() + 1))).toBe(true);

    await attempt('1.1.1.1', new Date(START.getTime() + 2));
    expect(await limiter.checkAndHit('1.1.1.1', new Date(START.getTime() + 3))).toBe(false);

    // «Рестарт»: новый экземпляр видит те же попытки из общей таблицы.
    const afterRestart = createIpRateLimiter(db, 2, 1000);
    expect(await afterRestart.checkAndHit('1.1.1.1', new Date(START.getTime() + 4))).toBe(false);
    expect(await afterRestart.checkAndHit('2.2.2.2', new Date(START.getTime() + 4))).toBe(true);
  });

  it('окно IP-лимита скользит', async () => {
    const limiter = createIpRateLimiter(db, 1, 1000);
    await attempt('1.1.1.1', START);

    expect(await limiter.checkAndHit('1.1.1.1', new Date(START.getTime() + 500))).toBe(false);
    expect(await limiter.checkAndHit('1.1.1.1', new Date(START.getTime() + 1001))).toBe(true);
  });

  it('ретеншн удаляет старые попытки и сохраняет свежие', async () => {
    const now = new Date();
    await attempt('1.1.1.1', new Date(now.getTime() - LOGIN_ATTEMPTS_RETENTION_MS - 60_000));
    await attempt('2.2.2.2', new Date(now.getTime() - 60_000));

    expect(await pruneLoginAttempts(db, now)).toBe(1);
    expect(await db.loginAttempt.count()).toBe(1);
  });
});
