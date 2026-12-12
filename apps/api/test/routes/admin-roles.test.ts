import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { buildApp } from '../../src/app.js';
import type { Db } from '../../src/db.js';
import { prepareTestDb, resetDb } from '../helpers/db.js';
import { TEST_PASSWORD, cookieOf, loginRequest, seedUser, testConfig } from '../helpers/auth.js';

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

interface RolePermissionBody {
  moduleKey: string;
  level: string;
  unknown: boolean;
}

interface RoleBody {
  id: string;
  name: string;
  isActive: boolean;
  permissions: RolePermissionBody[];
  actions: { edit: { allowed: boolean; reason: string | null } };
}

describe.skipIf(!TEST_DATABASE_URL)('/api/admin/roles', () => {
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

  async function createRole(name: string, permissions: Record<string, string>, cookie: string): Promise<RoleBody> {
    const res = await write('POST', '/api/admin/roles', { name, permissions }, cookie);
    expect(res.statusCode).toBe(201);
    return (res.json() as { role: RoleBody }).role;
  }

  it('GET /admin/modules отдаёт реестр модулей', async () => {
    await seedUser(db, { login: 'viewer', adminLevel: 'view', mustChangePassword: false });
    const cookie = await loginAs('viewer');
    const res = await app.inject({ method: 'GET', url: '/api/admin/modules', headers: { cookie } });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      modules: [
        { key: 'admin', title: 'Администрирование' },
        { key: 'technologist', title: 'Технолог' },
      ],
    });
  });

  it('создаёт роль, отдаёт матрицу и пишет аудит', async () => {
    await seedUser(db, { login: 'admin', adminLevel: 'full', mustChangePassword: false });
    const cookie = await loginAs('admin');

    const role = await createRole('Наблюдатель', { admin: 'view' }, cookie);
    expect(role.name).toBe('Наблюдатель');
    expect(role.permissions).toEqual([{ moduleKey: 'admin', level: 'view', unknown: false }]);
    expect(role.actions.edit.allowed).toBe(true);

    const list = await app.inject({ method: 'GET', url: '/api/admin/roles', headers: { cookie } });
    expect(list.statusCode).toBe(200);
    expect((list.json() as { roles: RoleBody[] }).roles.map((item) => item.name)).toContain('Наблюдатель');

    const event = await db.auditEvent.findFirstOrThrow({ where: { entity: 'role', action: 'create' } });
    expect(event.entityId).toBe(role.id);
    expect(event.after).toMatchObject({ name: 'Наблюдатель' });
  });

  it('помечает неизвестные ключи и чистит их при сохранении матрицы', async () => {
    await seedUser(db, { login: 'admin', adminLevel: 'full', mustChangePassword: false });
    const cookie = await loginAs('admin');
    const role = await createRole('Старая', { admin: 'view' }, cookie);
    await db.rolePermission.create({ data: { roleId: role.id, moduleKey: 'warehouse', level: 'full' } });

    const list = await app.inject({ method: 'GET', url: '/api/admin/roles', headers: { cookie } });
    const listed = (list.json() as { roles: RoleBody[] }).roles.find((item) => item.id === role.id);
    expect(listed?.permissions).toContainEqual({ moduleKey: 'warehouse', level: 'full', unknown: true });

    const updated = await write('PATCH', `/api/admin/roles/${role.id}`, { permissions: { admin: 'view' } }, cookie);
    expect(updated.statusCode).toBe(200);
    expect(await db.rolePermission.count({ where: { roleId: role.id } })).toBe(1);
    expect(await db.rolePermission.count({ where: { roleId: role.id, moduleKey: 'warehouse' } })).toBe(0);
  });

  it('не даёт edit-админу выдать право выше своего', async () => {
    await seedUser(db, { login: 'editor', adminLevel: 'edit', mustChangePassword: false });
    const cookie = await loginAs('editor');

    const forbidden = await write('POST', '/api/admin/roles', { name: 'Свои', permissions: { admin: 'full' } }, cookie);
    expect(forbidden.statusCode).toBe(403);
    expect(forbidden.json()).toMatchObject({ code: 'forbidden_role_change' });

    const role = await createRole('Наблюдатели', { admin: 'view' }, cookie);
    const escalation = await write(
      'PATCH',
      `/api/admin/roles/${role.id}`,
      { permissions: { admin: 'edit' } },
      cookie,
    );
    expect(escalation.statusCode).toBe(403);
    expect(escalation.json()).toMatchObject({ code: 'forbidden_role_change' });
  });

  it('guarded: нельзя ослабить последнюю роль с admin: full', async () => {
    const { userId } = await seedUser(db, { login: 'admin', adminLevel: 'full', mustChangePassword: false });
    const cookie = await loginAs('admin');
    const ownRole = await db.role.findFirstOrThrow({ where: { name: 'Администратор-admin' } });

    const deactivate = await write('PATCH', `/api/admin/roles/${ownRole.id}`, { isActive: false }, cookie);
    expect(deactivate.statusCode).toBe(409);
    expect(deactivate.json()).toMatchObject({ code: 'admin_guard' });

    const weaken = await write(
      'PATCH',
      `/api/admin/roles/${ownRole.id}`,
      { permissions: { admin: 'view' } },
      cookie,
    );
    expect(weaken.statusCode).toBe(409);
    expect(weaken.json()).toMatchObject({ code: 'admin_guard' });

    const second = await createRole('Второй админ', { admin: 'full' }, cookie);
    await db.userRole.create({ data: { userId, roleId: second.id } });
    const allowed = await write('PATCH', `/api/admin/roles/${ownRole.id}`, { isActive: false }, cookie);
    expect(allowed.statusCode).toBe(200);

    const weakenLast = await write('PATCH', `/api/admin/roles/${second.id}`, { permissions: { admin: 'view' } }, cookie);
    expect(weakenLast.statusCode).toBe(409);
  });

  it('не даёт дубль имени и отвергает невалидную матрицу', async () => {
    await seedUser(db, { login: 'admin', adminLevel: 'full', mustChangePassword: false });
    const cookie = await loginAs('admin');
    await createRole('Уникальная', { admin: 'view' }, cookie);

    const duplicate = await write('POST', '/api/admin/roles', { name: 'Уникальная' }, cookie);
    expect(duplicate.statusCode).toBe(409);
    expect(duplicate.json()).toMatchObject({ code: 'role_name_taken' });

    const invalidLevel = await write(
      'POST',
      '/api/admin/roles',
      { name: 'Роль', permissions: { admin: 'write' } },
      cookie,
    );
    expect(invalidLevel.statusCode).toBe(400);

    const unknownModule = await write(
      'POST',
      '/api/admin/roles',
      { name: 'Роль', permissions: { warehouse: 'view' } },
      cookie,
    );
    expect(unknownModule.statusCode).toBe(400);

    const extra = await write('POST', '/api/admin/roles', { name: 'Роль', isAdmin: true }, cookie);
    expect(extra.statusCode).toBe(400);
  });

  it('обновляет матрицу и пишет «было/стало»', async () => {
    await seedUser(db, { login: 'admin', adminLevel: 'full', mustChangePassword: false });
    const cookie = await loginAs('admin');
    const role = await createRole('Роль', { admin: 'view' }, cookie);

    const res = await write('PATCH', `/api/admin/roles/${role.id}`, { permissions: { admin: 'edit' } }, cookie);
    expect(res.statusCode).toBe(200);
    const updated = (res.json() as { role: RoleBody }).role;
    expect(updated.permissions).toEqual([{ moduleKey: 'admin', level: 'edit', unknown: false }]);

    const event = await db.auditEvent.findFirstOrThrow({ where: { entity: 'role', action: 'update' } });
    expect(event.before).toMatchObject({ name: 'Роль' });
    expect(event.after).toMatchObject({ name: 'Роль' });
  });

  it('показывает actions по правам актора', async () => {
    await seedUser(db, { login: 'editor', adminLevel: 'edit', mustChangePassword: false });
    const cookie = await loginAs('editor');
    const role = await createRole('Наблюдатели', { admin: 'view' }, cookie);
    expect(role.actions.edit.allowed).toBe(true);

    const list = await app.inject({ method: 'GET', url: '/api/admin/roles', headers: { cookie } });
    const own = (list.json() as { roles: RoleBody[] }).roles.find((item) => item.name === 'Администратор-editor');
    expect(own?.actions.edit.allowed).toBe(false);
    expect(own?.actions.edit.reason).toEqual(expect.any(String));
  });
});
