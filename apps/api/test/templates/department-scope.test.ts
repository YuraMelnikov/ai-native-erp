// Шаблон теста видимости по подразделениям (ТЗ §6, AGENTS.md §4.4). Копируется в каждый
// data-модуль с полем departmentId: чужое не видно ни списком, ни по id, и это 404.
// Если модуль забыл scopeWhere хотя бы в одном чтении, этот тест в его файле станет красным.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../../src/app.js';
import { requireAccess } from '../../src/access/require-access.js';
import { scopeWhere } from '../../src/access/scope-where.js';
import type { Db } from '../../src/db.js';
import { sendError } from '../../src/errors.js';
import { prepareTestDb, resetDb } from '../helpers/db.js';
import { TEST_PASSWORD, cookieOf, loginRequest, seedUser, testConfig } from '../helpers/auth.js';

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)('шаблон: видимость по подразделениям', () => {
  let db: Db;
  let app: FastifyInstance;

  beforeAll(async () => {
    db = await prepareTestDb();
  });

  beforeEach(async () => {
    await resetDb(db);
    app = buildApp(testConfig, { db });
    // Записи модуля — привязки пользователей к подразделениям (модель с departmentId).
    app.get('/api/_template/records', { preHandler: requireAccess('admin', 'view') }, async (request) => {
      const user = request.user;
      if (!user) return [];
      return db.userDepartment.findMany({
        where: scopeWhere(user),
        select: { userId: true, departmentId: true },
      });
    });
    app.get<{ Params: { userId: string } }>(
      '/api/_template/records/:userId',
      { preHandler: requireAccess('admin', 'view') },
      async (request, reply) => {
        const user = request.user;
        if (!user) return sendError(reply, 401, 'unauthorized', 'Требуется вход');
        const record = await db.userDepartment.findFirst({
          where: { userId: request.params.userId, ...scopeWhere(user) },
        });
        if (!record) return sendError(reply, 404, 'not_found', 'Запись не найдена');
        return record;
      },
    );
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it('пользователь А не видит записи Б ни списком, ни по id', async () => {
    const departmentA = await db.department.create({ data: { name: 'Подразделение А' } });
    const departmentB = await db.department.create({ data: { name: 'Подразделение Б' } });
    const userA = await seedUser(db, {
      login: 'alice',
      adminLevel: 'view',
      mustChangePassword: false,
      departmentIds: [departmentA.id],
    });
    const userB = await seedUser(db, {
      login: 'bob',
      adminLevel: 'view',
      mustChangePassword: false,
      departmentIds: [departmentB.id],
    });

    const login = await loginRequest(app, { login: 'alice', password: TEST_PASSWORD });
    expect(login.statusCode).toBe(200);
    const cookie = cookieOf(login);

    const list = await app.inject({ method: 'GET', url: '/api/_template/records', headers: { cookie } });
    expect(list.statusCode).toBe(200);
    const rows = list.json() as Array<{ userId: string; departmentId: string }>;
    expect(rows).toHaveLength(1);
    expect(rows[0]).toEqual({ userId: userA.userId, departmentId: departmentA.id });

    const own = await app.inject({
      method: 'GET',
      url: `/api/_template/records/${userA.userId}`,
      headers: { cookie },
    });
    expect(own.statusCode).toBe(200);

    const foreign = await app.inject({
      method: 'GET',
      url: `/api/_template/records/${userB.userId}`,
      headers: { cookie },
    });
    expect(foreign.statusCode).toBe(404);
    expect(foreign.json()).toMatchObject({ code: 'not_found' });

    // Запись Б существует — 404 именно из-за фильтра, а не из-за её отсутствия.
    expect(await db.userDepartment.count()).toBe(2);
  });
});
