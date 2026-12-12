import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { audit, sanitizeAuditPayload } from '../src/audit.js';
import type { Db } from '../src/db.js';
import { prepareTestDb, resetDb } from './helpers/db.js';

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

describe('sanitizeAuditPayload', () => {
  it('вырезает пароли, хеши, токены и cookie на любой глубине', () => {
    const payload = {
      name: 'Склад',
      password: 'secret',
      passwordHash: 'hash',
      token: 'token',
      nested: { cookie: 'cookie', authorization: 'Bearer x', ok: 1, items: [{ secret: 's', id: '1' }] },
    };
    expect(sanitizeAuditPayload(payload)).toEqual({
      name: 'Склад',
      nested: { ok: 1, items: [{ id: '1' }] },
    });
  });

  it('переводит даты в ISO и не падает на пустом значении', () => {
    expect(sanitizeAuditPayload({ at: new Date('2026-12-12T12:00:00.000Z') })).toEqual({
      at: '2026-12-12T12:00:00.000Z',
    });
    expect(sanitizeAuditPayload(undefined)).toBeUndefined();
    expect(sanitizeAuditPayload(null)).toBeUndefined();
  });
});

describe.skipIf(!TEST_DATABASE_URL)('audit', () => {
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

  async function createActor(): Promise<string> {
    const actor = await db.user.create({
      data: { login: 'actor', fullName: 'Админ', passwordHash: 'hash' },
    });
    return actor.id;
  }

  it('пишет событие в той же транзакции, что и изменение', async () => {
    const actorId = await createActor();
    let departmentId = '';

    await db.$transaction(async (tx) => {
      const department = await tx.department.create({ data: { name: 'Склад' } });
      departmentId = department.id;
      await audit(tx, {
        actorId,
        action: 'create',
        entity: 'department',
        entityId: department.id,
        before: { name: 'Старое', passwordHash: 'secret', nested: { token: 't' } },
        after: { name: 'Склад', isActive: true },
      });
    });

    const event = await db.auditEvent.findFirstOrThrow();
    expect(event.actorId).toBe(actorId);
    expect(event.action).toBe('create');
    expect(event.entity).toBe('department');
    expect(event.entityId).toBe(departmentId);
    expect(event.before).toEqual({ name: 'Старое', nested: {} });
    expect(event.after).toEqual({ name: 'Склад', isActive: true });
  });

  it('откатывается вместе с транзакцией', async () => {
    const actorId = await createActor();
    await expect(
      db.$transaction(async (tx) => {
        await audit(tx, { actorId, action: 'create', entity: 'department', entityId: 'x' });
        throw new Error('rollback');
      }),
    ).rejects.toThrow('rollback');

    expect(await db.auditEvent.count()).toBe(0);
  });
});
