import { passwordSchema } from '@erp/shared';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { buildApp } from '../../src/app.js';
import type { Db } from '../../src/db.js';
import { prepareTestDb, resetDb } from '../helpers/db.js';
import { TEST_PASSWORD, cookieOf, loginRequest, seedUser, testConfig } from '../helpers/auth.js';

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

interface UserBody {
  id: string;
  login: string;
  fullName: string;
  isActive: boolean;
  mustChangePassword: boolean;
  roleIds: string[];
  departmentIds: string[];
  actions: { editRoles: { allowed: boolean; reason: string | null }; deactivate: { allowed: boolean } };
}

describe.skipIf(!TEST_DATABASE_URL)('/api/admin/users', () => {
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

  async function loginAs(login: string, password = TEST_PASSWORD): Promise<string> {
    const res = await loginRequest(app, { login, password });
    expect(res.statusCode).toBe(200);
    return cookieOf(res);
  }

  function write(
    method: 'POST' | 'PATCH' | 'DELETE',
    url: string,
    payload: Record<string, unknown> | undefined,
    cookie: string,
  ): Promise<LightMyRequestResponse> {
    return app.inject({
      method,
      url,
      ...(payload ? { payload } : {}),
      headers: { cookie, 'x-requested-with': 'XMLHttpRequest' },
    });
  }

  async function createViewRole(name = 'Наблюдатель'): Promise<string> {
    const role = await db.role.create({
      data: { name, permissions: { create: { moduleKey: 'admin', level: 'view' } } },
    });
    return role.id;
  }

  it('ищет пользователей, отдаёт actions и не отдаёт passwordHash', async () => {
    await seedUser(db, { login: 'admin', adminLevel: 'full', mustChangePassword: false });
    await seedUser(db, { login: 'alice', adminLevel: 'view', mustChangePassword: false });
    await seedUser(db, { login: 'bob', adminLevel: 'view', mustChangePassword: false });
    const cookie = await loginAs('admin');

    const found = await app.inject({ method: 'GET', url: '/api/admin/users?search=ali', headers: { cookie } });
    expect(found.statusCode).toBe(200);
    const body = found.json() as { users: UserBody[]; total: number };
    expect(body.total).toBe(1);
    expect(body.users[0]?.login).toBe('alice');
    expect(body.users[0]?.actions.editRoles.allowed).toBe(true);
    expect(JSON.stringify(body)).not.toContain('passwordHash');

    const all = await app.inject({ method: 'GET', url: '/api/admin/users', headers: { cookie } });
    const allBody = all.json() as { users: UserBody[]; total: number };
    expect(allBody.total).toBe(3);
    const self = allBody.users.find((user) => user.login === 'admin');
    expect(self?.actions.editRoles.allowed).toBe(false);
  });

  it('создаёт пользователя с временным паролем, ролями и подразделениями', async () => {
    await seedUser(db, { login: 'admin', adminLevel: 'full', mustChangePassword: false });
    const cookie = await loginAs('admin');
    const roleId = await createViewRole();
    const department = await db.department.create({ data: { name: 'Склад' } });

    const res = await write(
      'POST',
      '/api/admin/users',
      { login: 'worker', fullName: 'Работник', roleIds: [roleId], departmentIds: [department.id] },
      cookie,
    );
    expect(res.statusCode).toBe(201);
    const body = res.json() as { user: UserBody; temporaryPassword: string };
    expect(body.user.login).toBe('worker');
    expect(body.user.mustChangePassword).toBe(true);
    expect(body.user.roleIds).toEqual([roleId]);
    expect(body.user.departmentIds).toEqual([department.id]);
    expect(passwordSchema.safeParse(body.temporaryPassword).success).toBe(true);
    expect(JSON.stringify(body.user)).not.toContain('passwordHash');

    const event = await db.auditEvent.findFirstOrThrow({ where: { entity: 'user', action: 'create' } });
    expect(event.after).not.toHaveProperty('passwordHash');

    const login = await loginRequest(app, { login: 'worker', password: body.temporaryPassword });
    expect(login.statusCode).toBe(200);
    expect((login.json() as { user: { mustChangePassword: boolean } }).user.mustChangePassword).toBe(true);
    const workerCookie = cookieOf(login);

    const blocked = await app.inject({ method: 'GET', url: '/api/admin/users', headers: { cookie: workerCookie } });
    expect(blocked.statusCode).toBe(403);
    expect(blocked.json()).toMatchObject({ code: 'must_change_password' });

    const changed = await write(
      'POST',
      '/api/auth/change-password',
      { currentPassword: body.temporaryPassword, newPassword: 'WorkerPass12!' },
      workerCookie,
    );
    expect(changed.statusCode).toBe(204);
    const allowed = await app.inject({ method: 'GET', url: '/api/admin/users', headers: { cookie: workerCookie } });
    expect(allowed.statusCode).toBe(200);
  });

  it('не даёт занять логин и externalId', async () => {
    await seedUser(db, { login: 'admin', adminLevel: 'full', mustChangePassword: false });
    const cookie = await loginAs('admin');
    expect(
      (
        await write(
          'POST',
          '/api/admin/users',
          { login: 'worker', fullName: 'Работник', externalId: '1C-1' },
          cookie,
        )
      ).statusCode,
    ).toBe(201);

    const duplicateLogin = await write(
      'POST',
      '/api/admin/users',
      { login: 'worker', fullName: 'Другой' },
      cookie,
    );
    expect(duplicateLogin.statusCode).toBe(409);
    expect(duplicateLogin.json()).toMatchObject({ code: 'login_taken' });

    const duplicateExternal = await write(
      'POST',
      '/api/admin/users',
      { login: 'worker2', fullName: 'Другой', externalId: '1C-1' },
      cookie,
    );
    expect(duplicateExternal.statusCode).toBe(409);
    expect(duplicateExternal.json()).toMatchObject({ code: 'external_id_taken' });
  });

  it('не даёт edit-админу создать или изменить более сильного пользователя', async () => {
    await seedUser(db, { login: 'editor', adminLevel: 'edit', mustChangePassword: false });
    await seedUser(db, { login: 'strong', adminLevel: 'full', mustChangePassword: false });
    const cookie = await loginAs('editor');

    const fullRole = await db.role.create({
      data: { name: 'Полный', permissions: { create: { moduleKey: 'admin', level: 'full' } } },
    });
    const createFull = await write(
      'POST',
      '/api/admin/users',
      { login: 'new-full', fullName: 'Новый', roleIds: [fullRole.id] },
      cookie,
    );
    expect(createFull.statusCode).toBe(403);
    expect(createFull.json()).toMatchObject({ code: 'forbidden_change' });

    const viewRole = await createViewRole();
    const createView = await write(
      'POST',
      '/api/admin/users',
      { login: 'new-view', fullName: 'Новый', roleIds: [viewRole] },
      cookie,
    );
    expect(createView.statusCode).toBe(201);

    const strong = await db.user.findUniqueOrThrow({ where: { login: 'strong' } });
    const changeStrong = await write('PATCH', `/api/admin/users/${strong.id}`, { fullName: 'Другое' }, cookie);
    expect(changeStrong.statusCode).toBe(403);
    expect(changeStrong.json()).toMatchObject({ code: 'forbidden_change' });

    const self = await db.user.findUniqueOrThrow({ where: { login: 'editor' } });
    const department = await db.department.create({ data: { name: 'Склад' } });
    const selfDepartments = await write(
      'PATCH',
      `/api/admin/users/${self.id}`,
      { departmentIds: [department.id] },
      cookie,
    );
    expect(selfDepartments.statusCode).toBe(403);
    expect(selfDepartments.json()).toMatchObject({ code: 'forbidden_change' });
  });

  it('деактивирует пользователя, отзывает сессии и защищает себя', async () => {
    const { userId } = await seedUser(db, { login: 'admin', adminLevel: 'full', mustChangePassword: false });
    await seedUser(db, { login: 'worker', adminLevel: 'view', mustChangePassword: false });
    const cookie = await loginAs('admin');
    await loginAs('worker');
    const worker = await db.user.findUniqueOrThrow({ where: { login: 'worker' } });
    expect(await db.session.count({ where: { userId: worker.id } })).toBe(1);

    const deactivated = await write('PATCH', `/api/admin/users/${worker.id}`, { isActive: false }, cookie);
    expect(deactivated.statusCode).toBe(200);
    expect((deactivated.json() as { user: UserBody }).user.isActive).toBe(false);
    expect(await db.session.count({ where: { userId: worker.id } })).toBe(0);
    expect((await loginRequest(app, { login: 'worker', password: TEST_PASSWORD })).statusCode).toBe(401);

    const selfDeactivate = await write('PATCH', `/api/admin/users/${userId}`, { isActive: false }, cookie);
    expect(selfDeactivate.statusCode).toBe(409);
    expect(selfDeactivate.json()).toMatchObject({ code: 'admin_guard' });

    const selfRoles = await write('PATCH', `/api/admin/users/${userId}`, { roleIds: [] }, cookie);
    expect(selfRoles.statusCode).toBe(409);
    expect(selfRoles.json()).toMatchObject({ code: 'admin_guard' });
  });

  it('сбрасывает пароль и отзывает сессии', async () => {
    await seedUser(db, { login: 'admin', adminLevel: 'full', mustChangePassword: false });
    const { userId } = await seedUser(db, { login: 'worker', adminLevel: 'view', mustChangePassword: false });
    const cookie = await loginAs('admin');
    await loginAs('worker');

    const res = await write('POST', `/api/admin/users/${userId}/reset-password`, {}, cookie);
    expect(res.statusCode).toBe(200);
    const temporaryPassword = (res.json() as { temporaryPassword: string }).temporaryPassword;
    expect(passwordSchema.safeParse(temporaryPassword).success).toBe(true);
    expect(await db.session.count({ where: { userId } })).toBe(0);

    expect((await loginRequest(app, { login: 'worker', password: TEST_PASSWORD })).statusCode).toBe(401);
    const relogin = await loginRequest(app, { login: 'worker', password: temporaryPassword });
    expect(relogin.statusCode).toBe(200);
    expect((relogin.json() as { user: { mustChangePassword: boolean } }).user.mustChangePassword).toBe(true);

    const event = await db.auditEvent.findFirstOrThrow({ where: { entity: 'user', action: 'reset_password' } });
    expect(event.entityId).toBe(userId);
  });

  it('проверяет вход, CSRF, query и ссылки на роли', async () => {
    await seedUser(db, { login: 'admin', adminLevel: 'full', mustChangePassword: false });
    expect((await app.inject({ method: 'GET', url: '/api/admin/users' })).statusCode).toBe(401);

    const cookie = await loginAs('admin');
    const noCsrf = await app.inject({
      method: 'POST',
      url: '/api/admin/users',
      payload: { login: 'worker', fullName: 'Работник' },
      headers: { cookie },
    });
    expect(noCsrf.statusCode).toBe(403);

    const extra = await write('POST', '/api/admin/users', { login: 'worker', fullName: 'Работник', isAdmin: true }, cookie);
    expect(extra.statusCode).toBe(400);

    const badPage = await app.inject({ method: 'GET', url: '/api/admin/users?page=0', headers: { cookie } });
    expect(badPage.statusCode).toBe(400);

    const badRole = await write(
      'POST',
      '/api/admin/users',
      { login: 'worker', fullName: 'Работник', roleIds: ['00000000-0000-4000-8000-000000000001'] },
      cookie,
    );
    expect(badRole.statusCode).toBe(400);
    expect(badRole.json()).toMatchObject({ code: 'invalid_reference' });
  });
});
