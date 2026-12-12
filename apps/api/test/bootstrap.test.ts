import { passwordSchema } from '@erp/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { BOOTSTRAP_ROLE_NAME, bootstrapAdmin, countActiveAdmins } from '../src/bootstrap.js';
import { verifyPassword } from '../src/auth/password.js';
import type { Db } from '../src/db.js';
import { prepareTestDb, resetDb } from './helpers/db.js';

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)('bootstrap первого администратора', () => {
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

  it('по умолчанию только проверяет и ничего не пишет', async () => {
    const result = await bootstrapAdmin(db, { login: 'root', apply: false });
    expect(result).toEqual({ status: 'dry_run', login: 'root', roleAction: 'create' });
    expect(await db.role.count()).toBe(0);
    expect(await db.user.count()).toBe(0);
  });

  it('с --apply создаёт роль и пользователя, пароль показывается один раз', async () => {
    const result = await bootstrapAdmin(db, { login: 'root', fullName: 'Первый Админ', apply: true });
    expect(result.status).toBe('created');
    if (result.status !== 'created') return;
    expect(passwordSchema.safeParse(result.temporaryPassword).success).toBe(true);

    const role = await db.role.findUniqueOrThrow({
      where: { name: BOOTSTRAP_ROLE_NAME },
      include: { permissions: true },
    });
    expect(role.permissions).toEqual([
      expect.objectContaining({ moduleKey: 'admin', level: 'full' }),
    ]);

    const user = await db.user.findUniqueOrThrow({ where: { login: 'root' }, include: { roles: true } });
    expect(user.fullName).toBe('Первый Админ');
    expect(user.allDepartments).toBe(true);
    expect(user.mustChangePassword).toBe(true);
    expect(user.roles).toHaveLength(1);
    expect(user.roles[0]?.roleId).toBe(role.id);
    expect(user.passwordHash).not.toBe(result.temporaryPassword);
    expect(await verifyPassword(user.passwordHash, result.temporaryPassword)).toBe(true);
    expect(await countActiveAdmins(db)).toBe(1);

    const dryRunAgain = await bootstrapAdmin(db, { login: 'root', apply: true });
    expect(dryRunAgain).toEqual({ status: 'already_admin', adminCount: 1 });
    expect(await db.user.count()).toBe(1);
  });

  it('не трогает занятый логин', async () => {
    await db.user.create({ data: { login: 'root', fullName: 'Занятый', passwordHash: 'x' } });
    const result = await bootstrapAdmin(db, { login: 'root', apply: true });
    expect(result).toEqual({ status: 'login_taken', login: 'root' });
    expect(await db.role.count()).toBe(0);
  });

  it('дополняет существующую роль «Администратор» до admin: full', async () => {
    const role = await db.role.create({
      data: { name: BOOTSTRAP_ROLE_NAME, isActive: false, permissions: { create: { moduleKey: 'admin', level: 'view' } } },
    });

    const result = await bootstrapAdmin(db, { login: 'root', apply: true });
    expect(result.status).toBe('created');
    if (result.status !== 'created') return;
    expect(result.roleAction).toBe('update');
    expect(result.roleId).toBe(role.id);

    const updated = await db.role.findUniqueOrThrow({ where: { id: role.id }, include: { permissions: true } });
    expect(updated.isActive).toBe(true);
    expect(updated.permissions).toContainEqual(expect.objectContaining({ moduleKey: 'admin', level: 'full' }));
  });
});
