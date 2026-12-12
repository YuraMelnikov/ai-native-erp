import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../../src/app.js';
import type { Db } from '../../src/db.js';
import { prepareTestDb, resetDb } from '../helpers/db.js';
import { cookieOf, loginRequest, seedUser, testConfig, TEST_PASSWORD } from '../helpers/auth.js';

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)('/api/admin/audit', () => {
  let db: Db;
  let app: FastifyInstance;
  let adminId: string;
  let editorId: string;

  beforeAll(async () => {
    db = await prepareTestDb();
  });

  beforeEach(async () => {
    await resetDb(db);
    app = buildApp(testConfig, { db });
    await app.ready();

    adminId = (await seedUser(db, { login: 'admin', adminLevel: 'full', mustChangePassword: false })).userId;
    editorId = (await seedUser(db, { login: 'editor', adminLevel: 'edit', mustChangePassword: false })).userId;

    await db.auditEvent.create({
      data: {
        actorId: adminId,
        action: 'create',
        entity: 'department',
        entityId: '10000000-0000-4000-8000-000000000001',
        after: { name: 'Склад' },
        createdAt: new Date('2026-12-01T10:00:00.000Z'),
      },
    });
    await db.auditEvent.create({
      data: {
        actorId: editorId,
        action: 'update',
        entity: 'role',
        entityId: '20000000-0000-4000-8000-000000000002',
        before: { name: 'Старое' },
        after: { name: 'Новое' },
        createdAt: new Date('2026-12-05T10:00:00.000Z'),
      },
    });
    await db.auditEvent.create({
      data: {
        actorId: adminId,
        action: 'update',
        entity: 'user',
        entityId: '30000000-0000-4000-8000-000000000003',
        after: { isActive: false },
        createdAt: new Date('2026-12-10T10:00:00.000Z'),
      },
    });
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

  interface AuditResponse {
    events: Array<{
      id: string;
      actor: { id: string; login: string; fullName: string };
      action: string;
      entity: string;
      before: unknown;
      after: unknown;
      createdAt: string;
    }>;
    total: number;
  }

  it('отдаёт журнал, фильтрует по сущности, автору и датам, пагинирует', async () => {
    const cookie = await loginAs('admin');

    const all = await app.inject({ method: 'GET', url: '/api/admin/audit', headers: { cookie } });
    expect(all.statusCode).toBe(200);
    const body = all.json() as AuditResponse;
    expect(body.total).toBe(3);
    expect(body.events[0]?.entity).toBe('user');
    expect(body.events[0]?.actor.login).toBe('admin');
    expect(body.events[1]?.before).toEqual({ name: 'Старое' });
    expect(body.events[1]?.after).toEqual({ name: 'Новое' });

    const byEntity = await app.inject({ method: 'GET', url: '/api/admin/audit?entity=role', headers: { cookie } });
    expect((byEntity.json() as AuditResponse).events).toHaveLength(1);

    const byActor = await app.inject({
      method: 'GET',
      url: `/api/admin/audit?actorId=${editorId}`,
      headers: { cookie },
    });
    expect((byActor.json() as AuditResponse).events).toHaveLength(1);

    const from = await app.inject({
      method: 'GET',
      url: '/api/admin/audit?from=2026-12-04T00:00:00.000Z',
      headers: { cookie },
    });
    expect((from.json() as AuditResponse).total).toBe(2);

    const to = await app.inject({
      method: 'GET',
      url: '/api/admin/audit?to=2026-12-06T00:00:00.000Z',
      headers: { cookie },
    });
    expect((to.json() as AuditResponse).total).toBe(2);

    const page = await app.inject({
      method: 'GET',
      url: '/api/admin/audit?page=2&pageSize=1',
      headers: { cookie },
    });
    const pageBody = page.json() as AuditResponse;
    expect(pageBody.total).toBe(3);
    expect(pageBody.events).toHaveLength(1);
    expect(pageBody.events[0]?.entity).toBe('role');
  });

  it('доступен только admin: full', async () => {
    const editor = await loginAs('editor');
    expect((await app.inject({ method: 'GET', url: '/api/admin/audit', headers: { cookie: editor } })).statusCode).toBe(
      403,
    );

    await seedUser(db, { login: 'viewer', adminLevel: 'view', mustChangePassword: false });
    const viewer = await loginAs('viewer');
    expect((await app.inject({ method: 'GET', url: '/api/admin/audit', headers: { cookie: viewer } })).statusCode).toBe(
      403,
    );

    expect((await app.inject({ method: 'GET', url: '/api/admin/audit' })).statusCode).toBe(401);
  });

  it('отвергает неверные фильтры', async () => {
    const cookie = await loginAs('admin');
    const badInterval = await app.inject({
      method: 'GET',
      url: '/api/admin/audit?from=2026-12-31T00:00:00.000Z&to=2026-12-01T00:00:00.000Z',
      headers: { cookie },
    });
    expect(badInterval.statusCode).toBe(400);
    expect(badInterval.json()).toMatchObject({ code: 'validation' });

    const extra = await app.inject({ method: 'GET', url: '/api/admin/audit?isAdmin=true', headers: { cookie } });
    expect(extra.statusCode).toBe(400);
  });
});
