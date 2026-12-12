import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { buildApp } from '../../src/app.js';
import type { Db } from '../../src/db.js';
import { prepareTestDb, resetDb } from '../helpers/db.js';
import { TEST_PASSWORD, cookieOf, loginRequest, seedUser, testConfig } from '../helpers/auth.js';

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)('/api/admin/departments', () => {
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

  function write(
    method: 'POST' | 'PATCH',
    url: string,
    payload: Record<string, unknown>,
    cookie: string,
  ): Promise<LightMyRequestResponse> {
    return app.inject({
      method,
      url,
      payload,
      headers: { cookie, 'x-requested-with': 'XMLHttpRequest' },
    });
  }

  async function createDepartment(name: string, cookie: string, extra: Record<string, unknown> = {}) {
    const res = await write('POST', '/api/admin/departments', { name, ...extra }, cookie);
    expect(res.statusCode).toBe(201);
    return res.json().department as { id: string; name: string; archivedAt: string | null };
  }

  it('создаёт подразделение, отдаёт список и пишет аудит', async () => {
    const { userId } = await seedUser(db, { login: 'admin', adminLevel: 'full', mustChangePassword: false });
    const cookie = await loginAs('admin');

    const res = await write('POST', '/api/admin/departments', { name: '  Склад  ' }, cookie);
    expect(res.statusCode).toBe(201);
    const body = res.json() as { department: { id: string; name: string; parentId: string | null } };
    expect(body.department.name).toBe('Склад');
    expect(body.department.parentId).toBeNull();

    const list = await app.inject({ method: 'GET', url: '/api/admin/departments', headers: { cookie } });
    expect(list.statusCode).toBe(200);
    expect(list.json()).toMatchObject({ departments: [{ id: body.department.id, name: 'Склад' }] });

    const event = await db.auditEvent.findFirstOrThrow();
    expect(event).toMatchObject({ actorId: userId, action: 'create', entity: 'department', entityId: body.department.id });
    expect(event.after).toMatchObject({ name: 'Склад' });
  });

  it('view читает, но не создаёт; edit создаёт', async () => {
    await seedUser(db, { login: 'viewer', adminLevel: 'view', mustChangePassword: false });
    await seedUser(db, { login: 'editor', adminLevel: 'edit', mustChangePassword: false });

    const viewer = await loginAs('viewer');
    expect(
      (await app.inject({ method: 'GET', url: '/api/admin/departments', headers: { cookie: viewer } })).statusCode,
    ).toBe(200);
    const forbidden = await write('POST', '/api/admin/departments', { name: 'Склад' }, viewer);
    expect(forbidden.statusCode).toBe(403);

    const editor = await loginAs('editor');
    expect((await write('POST', '/api/admin/departments', { name: 'Склад' }, editor)).statusCode).toBe(201);
  });

  it('переносит и запрещает цикл, проверяет родителя', async () => {
    await seedUser(db, { login: 'admin', adminLevel: 'full', mustChangePassword: false });
    const cookie = await loginAs('admin');
    const a = await createDepartment('А', cookie);
    const b = await createDepartment('Б', cookie);

    const moved = await write('PATCH', `/api/admin/departments/${b.id}`, { parentId: a.id }, cookie);
    expect(moved.statusCode).toBe(200);
    expect(moved.json()).toMatchObject({ department: { parentId: a.id } });

    const cycle = await write('PATCH', `/api/admin/departments/${a.id}`, { parentId: b.id }, cookie);
    expect(cycle.statusCode).toBe(409);
    expect(cycle.json()).toMatchObject({ code: 'cycle' });

    const missingParent = await write(
      'PATCH',
      `/api/admin/departments/${a.id}`,
      { parentId: '00000000-0000-4000-8000-000000000001' },
      cookie,
    );
    expect(missingParent.statusCode).toBe(404);
    expect(missingParent.json()).toMatchObject({ code: 'parent_not_found' });

    const badId = await write('PATCH', '/api/admin/departments/not-a-uuid', { name: 'X' }, cookie);
    expect(badId.statusCode).toBe(400);
    expect(badId.json()).toMatchObject({ code: 'validation' });
  });

  it('архивирует только пустое подразделение, восстанавливает', async () => {
    await seedUser(db, { login: 'admin', adminLevel: 'full', mustChangePassword: false });
    const cookie = await loginAs('admin');
    const parent = await createDepartment('Родитель', cookie);
    const child = await createDepartment('Ребёнок', cookie, { parentId: parent.id });
    await db.user.create({
      data: {
        login: 'worker',
        fullName: 'Работник',
        passwordHash: 'x',
        departments: { create: { departmentId: parent.id } },
      },
    });

    const withContents = await write('PATCH', `/api/admin/departments/${parent.id}`, { archived: true }, cookie);
    expect(withContents.statusCode).toBe(409);
    expect(withContents.json()).toMatchObject({ code: 'not_empty' });

    const childArchived = await write(
      'PATCH',
      `/api/admin/departments/${child.id}`,
      { archived: true },
      cookie,
    );
    expect(childArchived.statusCode).toBe(200);
    expect((childArchived.json() as { department: { archivedAt: string | null } }).department.archivedAt).not.toBeNull();

    const restored = await write('PATCH', `/api/admin/departments/${child.id}`, { archived: false }, cookie);
    expect(restored.statusCode).toBe(200);
    expect((restored.json() as { department: { archivedAt: string | null } }).department.archivedAt).toBeNull();

    const empty = await createDepartment('Пустое', cookie);
    const archived = await write('PATCH', `/api/admin/departments/${empty.id}`, { archived: true }, cookie);
    expect(archived.statusCode).toBe(200);
  });

  it('не даёт занять чужой externalId', async () => {
    await seedUser(db, { login: 'admin', adminLevel: 'full', mustChangePassword: false });
    const cookie = await loginAs('admin');
    const first = await createDepartment('Первый', cookie, { externalId: '1C-001' });
    const second = await createDepartment('Второй', cookie);

    const conflictCreate = await write(
      'POST',
      '/api/admin/departments',
      { name: 'Третий', externalId: '1C-001' },
      cookie,
    );
    expect(conflictCreate.statusCode).toBe(409);
    expect(conflictCreate.json()).toMatchObject({ code: 'external_id_taken' });

    const conflictUpdate = await write(
      'PATCH',
      `/api/admin/departments/${second.id}`,
      { externalId: '1C-001' },
      cookie,
    );
    expect(conflictUpdate.statusCode).toBe(409);

    const free = await write('PATCH', `/api/admin/departments/${second.id}`, { externalId: '1C-002' }, cookie);
    expect(free.statusCode).toBe(200);
    expect(first.name).toBe('Первый');
  });

  it('пишет в аудит «было/стало» при изменении', async () => {
    await seedUser(db, { login: 'admin', adminLevel: 'full', mustChangePassword: false });
    const cookie = await loginAs('admin');
    const department = await createDepartment('Старое имя', cookie);
    const res = await write('PATCH', `/api/admin/departments/${department.id}`, { name: 'Новое имя' }, cookie);
    expect(res.statusCode).toBe(200);

    const event = await db.auditEvent.findFirstOrThrow({ where: { action: 'update' } });
    expect(event.before).toMatchObject({ name: 'Старое имя' });
    expect(event.after).toMatchObject({ name: 'Новое имя' });
  });

  it('требует вход, CSRF и отвергает лишние поля', async () => {
    await seedUser(db, { login: 'admin', adminLevel: 'full', mustChangePassword: false });
    expect(
      (await app.inject({ method: 'GET', url: '/api/admin/departments' })).statusCode,
    ).toBe(401);

    const cookie = await loginAs('admin');
    const noCsrf = await app.inject({
      method: 'POST',
      url: '/api/admin/departments',
      payload: { name: 'Склад' },
      headers: { cookie },
    });
    expect(noCsrf.statusCode).toBe(403);

    const extra = await write('POST', '/api/admin/departments', { name: 'Склад', isAdmin: true }, cookie);
    expect(extra.statusCode).toBe(400);
    expect((extra.json() as { issues: unknown[] }).issues.length).toBeGreaterThan(0);
  });
});
