import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Db } from '../../src/db.js';
import {
  createSession,
  hashToken,
  resolveSession,
  revokeAllForUser,
  revokeSession,
  touchSession,
} from '../../src/auth/sessions.js';
import { prepareTestDb, resetDb } from '../helpers/db.js';

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)('серверные сессии', () => {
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

  async function seed(): Promise<{ userId: string; sessionId: string; token: string; parentId: string; childId: string }> {
    const department = await db.department.create({ data: { name: 'Склад' } });
    const child = await db.department.create({ data: { name: 'Склад-2', parentId: department.id } });
    const role = await db.role.create({
      data: { name: 'Наблюдатель', permissions: { create: { moduleKey: 'admin', level: 'view' } } },
    });
    const user = await db.user.create({
      data: {
        login: 'ivan',
        fullName: 'Иван',
        passwordHash: 'hash',
        roles: { create: { roleId: role.id } },
        departments: { create: { departmentId: department.id } },
      },
    });
    const session = await createSession(db, { userId: user.id, remember: false, userAgent: 'vitest' });
    return {
      userId: user.id,
      sessionId: session.sessionId,
      token: session.token,
      parentId: department.id,
      childId: child.id,
    };
  }

  it('создаёт сессию: в БД только SHA-256 от токена', async () => {
    const { userId, token, sessionId } = await seed();
    expect(userId).toBeTruthy();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);

    const stored = await db.session.findUniqueOrThrow({ where: { id: sessionId } });
    expect(stored.tokenHash).toBe(hashToken(token));
    expect(stored.tokenHash).toHaveLength(64);
    expect(stored.tokenHash).not.toBe(token);
    expect(stored.userAgent).toBe('vitest');
  });

  it('резолвит сессию в пользователя с уровнями и подразделениями', async () => {
    const { userId, token, parentId, childId } = await seed();
    const findMany = vi.spyOn(db.department, 'findMany');
    const user = await resolveSession(db, token);
    expect(findMany).not.toHaveBeenCalled();
    findMany.mockRestore();
    expect(user).not.toBeNull();
    expect(user?.id).toBe(userId);
    expect(user?.levels.admin).toBe('view');
    expect(user?.departmentIds).toHaveLength(1);
    expect(user?.departmentIds).toEqual([parentId]);
    expect(user?.departmentScope).toEqual(expect.arrayContaining([parentId, childId]));
    expect(await resolveSession(db, 'wrong-token')).toBeNull();
  });

  it('allDepartments не читает дерево подразделений', async () => {
    const { userId, token } = await seed();
    await db.user.update({ where: { id: userId }, data: { allDepartments: true } });
    const findMany = vi.spyOn(db.department, 'findMany');

    const user = await resolveSession(db, token);
    expect(user?.departmentScope).toBeNull();
    expect(findMany).not.toHaveBeenCalled();
    findMany.mockRestore();
  });

  it('не пускает по истёкшей сессии и неактивному пользователю', async () => {
    const { userId } = await seed();
    const expired = await createSession(db, { userId, remember: false }, new Date(Date.now() - 13 * 60 * 60 * 1000));
    expect(await resolveSession(db, expired.token)).toBeNull();

    const active = await createSession(db, { userId, remember: false });
    await db.user.update({ where: { id: userId }, data: { isActive: false } });
    expect(await resolveSession(db, active.token)).toBeNull();
  });

  it('продлевает сессию при активности', async () => {
    const { sessionId } = await seed();
    const before = await db.session.findUniqueOrThrow({ where: { id: sessionId } });
    const later = new Date(before.expiresAt.getTime() - 1000);
    const expiresAt = await touchSession(db, sessionId, false, later);

    const after = await db.session.findUniqueOrThrow({ where: { id: sessionId } });
    expect(expiresAt.getTime()).toBe(later.getTime() + 12 * 60 * 60 * 1000);
    expect(after.lastSeenAt.getTime()).toBe(later.getTime());
    expect(after.expiresAt.getTime()).toBe(expiresAt.getTime());
  });

  it('отзывает одну или все сессии пользователя', async () => {
    const { token } = await seed();
    const first = await db.session.findUniqueOrThrow({ where: { tokenHash: hashToken(token) } });

    expect(await revokeSession(db, token)).toBe(true);
    expect(await resolveSession(db, token)).toBeNull();
    expect(await revokeSession(db, token)).toBe(false);

    const second = await createSession(db, { userId: first.userId, remember: false });
    const third = await createSession(db, { userId: first.userId, remember: true });
    expect(await revokeAllForUser(db, first.userId, second.sessionId)).toBe(1);
    expect((await resolveSession(db, second.token))?.id).toBe(first.userId);
    expect(await resolveSession(db, third.token)).toBeNull();
  });
});
