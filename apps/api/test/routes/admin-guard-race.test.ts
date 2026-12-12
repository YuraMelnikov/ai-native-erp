import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { buildApp } from '../../src/app.js';
import type { Db } from '../../src/db.js';
import type { Prisma } from '../../src/generated/prisma/client.js';
import { prepareTestDb, resetDb } from '../helpers/db.js';
import { TEST_PASSWORD, cookieOf, loginRequest, seedUser, testConfig } from '../helpers/auth.js';

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

interface Deferred {
  readonly promise: Promise<void>;
  resolve: () => void;
}

function deferred(): Deferred {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

/**
 * Guard проверяет состояние до записи, поэтому гонку нужно воспроизвести детерминированно:
 * внешняя транзакция держит блокировки целевых строк, оба запроса проходят guard и встают
 * на UPDATE. Только после этого блокировки отпускаются — так обе проверки видят одно состояние.
 */
describe.skipIf(!TEST_DATABASE_URL)('guard последнего админа под конкуренцией', () => {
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

  function patch(
    url: string,
    payload: Record<string, unknown>,
    cookie: string,
  ): Promise<LightMyRequestResponse> {
    return app.inject({
      method: 'PATCH',
      url,
      payload,
      headers: { cookie, 'x-requested-with': 'XMLHttpRequest' },
    });
  }

  async function holdLock(
    lock: (tx: Prisma.TransactionClient) => Promise<unknown>,
  ): Promise<{ release: () => void; finished: Promise<void> }> {
    const locked = deferred();
    const release = deferred();
    const finished = db
      .$transaction(
        async (tx) => {
          await lock(tx);
          locked.resolve();
          await release.promise;
        },
        { timeout: 20_000, maxWait: 10_000 },
      )
      .then(() => undefined)
      .catch((error: unknown) => {
        locked.resolve();
        throw error;
      });
    await locked.promise;
    return { release: () => release.resolve(), finished };
  }

  /** Ждём, пока оба запроса дойдут до UPDATE и заблокируются на строках внешней транзакции. */
  async function waitForBlockedUpdates(prefix: string, expected: number): Promise<void> {
    const deadline = Date.now() + 5_000;
    for (;;) {
      const rows = await db.$queryRaw<{ blocked: number }[]>`
        SELECT count(*)::int AS blocked
        FROM pg_stat_activity
        WHERE datname = current_database()
          AND wait_event_type = 'Lock'
          AND query LIKE ${`${prefix}%`}
      `;
      const blocked = rows[0]?.blocked ?? 0;
      if (blocked >= expected) return;
      if (Date.now() > deadline) {
        throw new Error(`Не дождались блокировки ${expected} запросов «${prefix}» (сейчас ${blocked})`);
      }
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
  }

  it('два параллельных «снять последнего админа»: проходит ровно один', async () => {
    const first = await seedUser(db, { login: 'admin-a', adminLevel: 'full', mustChangePassword: false });
    const second = await seedUser(db, { login: 'admin-b', adminLevel: 'full', mustChangePassword: false });
    const firstCookie = await loginAs('admin-a');
    const secondCookie = await loginAs('admin-b');

    const holder = await holdLock(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "users" WHERE id IN (${first.userId}, ${second.userId}) FOR UPDATE`;
    });

    try {
      const requests = [
        patch(`/api/admin/users/${second.userId}`, { isActive: false }, firstCookie),
        patch(`/api/admin/users/${first.userId}`, { isActive: false }, secondCookie),
      ];
      await waitForBlockedUpdates('UPDATE "public"."users"', 2);
      holder.release();
      await holder.finished;

      const responses = await Promise.all(requests);
      expect(responses.map((response) => response.statusCode).sort((left, right) => left - right)).toEqual([
        200, 409,
      ]);
      const conflict = responses.find((response) => response.statusCode === 409);
      expect(conflict?.json()).toMatchObject({ code: 'admin_guard' });
      expect(await db.user.count({ where: { isActive: true } })).toBe(1);
    } finally {
      holder.release();
    }
  }, 20_000);

  it('два параллельных «выключить последнюю роль с admin: full»: проходит ровно один', async () => {
    const first = await seedUser(db, { login: 'admin-a', adminLevel: 'full', mustChangePassword: false });
    const second = await seedUser(db, { login: 'admin-b', adminLevel: 'full', mustChangePassword: false });
    const firstRole = await db.userRole.findFirstOrThrow({ where: { userId: first.userId } });
    const secondRole = await db.userRole.findFirstOrThrow({ where: { userId: second.userId } });
    const firstCookie = await loginAs('admin-a');
    const secondCookie = await loginAs('admin-b');

    const holder = await holdLock(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "roles" WHERE id IN (${firstRole.roleId}, ${secondRole.roleId}) FOR UPDATE`;
    });

    try {
      const requests = [
        patch(`/api/admin/roles/${secondRole.roleId}`, { isActive: false }, firstCookie),
        patch(`/api/admin/roles/${firstRole.roleId}`, { isActive: false }, secondCookie),
      ];
      await waitForBlockedUpdates('UPDATE "public"."roles"', 2);
      holder.release();
      await holder.finished;

      const responses = await Promise.all(requests);
      expect(responses.map((response) => response.statusCode).sort((left, right) => left - right)).toEqual([
        200, 409,
      ]);
      const conflict = responses.find((response) => response.statusCode === 409);
      expect(conflict?.json()).toMatchObject({ code: 'admin_guard' });
      expect(await db.role.count({ where: { isActive: true } })).toBe(1);
    } finally {
      holder.release();
    }
  }, 20_000);
});
