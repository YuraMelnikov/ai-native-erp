import { describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import type { AppConfig } from '../../src/config.js';
import type { Db } from '../../src/db.js';

const config: AppConfig = {
  NODE_ENV: 'test',
  API_HOST: '127.0.0.1',
  API_PORT: 3001,
  LOG_LEVEL: 'info',
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
};

function fakeDb(): Db {
  return { $disconnect: async () => {} } as unknown as Db;
}

describe('CSRF-заголовок', () => {
  it('отклоняет изменяющие методы без X-Requested-With', async () => {
    const app = buildApp(config, { db: fakeDb() });
    app.post('/api/_test', async () => ({ ok: true }));
    await app.ready();

    const res = await app.inject({ method: 'POST', url: '/api/_test' });
    expect(res.statusCode).toBe(403);
    expect(res.json()).toMatchObject({ code: 'csrf' });
    await app.close();
  });

  it('пропускает с заголовком и не трогает GET', async () => {
    const app = buildApp(config, { db: fakeDb() });
    app.post('/api/_test', async () => ({ ok: true }));
    await app.ready();

    const post = await app.inject({
      method: 'POST',
      url: '/api/_test',
      headers: { 'x-requested-with': 'XMLHttpRequest' },
    });
    expect(post.statusCode).toBe(200);

    const get = await app.inject({ method: 'GET', url: '/api/health' });
    expect(get.statusCode).toBe(200);
    await app.close();
  });
});
