import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Db } from '../../src/db.js';
import { prepareTestDb, resetDb } from './db.js';

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)('тестовый хелпер БД', () => {
  let db: Db;

  beforeAll(async () => {
    db = await prepareTestDb();
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it('применяет миграции и очищает таблицы', async () => {
    const department = await db.department.create({ data: { name: 'Тестовое подразделение' } });
    expect(department.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(await db.department.count()).toBe(1);

    await resetDb(db);
    expect(await db.department.count()).toBe(0);
  });

  it('отказывается работать с базой без суффикса _test', async () => {
    await expect(prepareTestDb('postgresql://erp@127.0.0.1:55432/erp')).rejects.toThrow(/_test/);
  });
});
