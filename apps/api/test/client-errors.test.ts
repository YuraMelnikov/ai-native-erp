import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import type { AppConfig } from '../src/config.js';
import type { Db } from '../src/db.js';

const config: AppConfig = {
  NODE_ENV: 'test',
  API_HOST: '127.0.0.1',
  API_PORT: 3001,
  LOG_LEVEL: 'info',
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
};

const fakeDb = { $disconnect: async () => {} } as unknown as Db;

describe('клиентские ошибки 4xx', () => {
  let app: FastifyInstance | null = null;

  afterEach(async () => {
    await app?.close();
    app = null;
  });

  async function makeApp(): Promise<FastifyInstance> {
    const instance = buildApp(config, { db: fakeDb });
    instance.get('/api/_client-error', async () => {
      const error = new Error('internal detail: SELECT * FROM users') as Error & { statusCode: number };
      error.statusCode = 400;
      throw error;
    });
    instance.get('/api/_server-error', async () => {
      throw new Error('secret stack trace');
    });
    await instance.ready();
    app = instance;
    return instance;
  }

  it('битый JSON — стабильный код и текст без позиции парсера', async () => {
    const instance = await makeApp();
    const res = await instance.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: '{"login":',
      headers: { 'content-type': 'application/json', 'x-requested-with': 'XMLHttpRequest' },
    });

    expect(res.statusCode).toBe(400);
    const body = res.json() as { code: string; message: string };
    expect(body.code).toBe('invalid_body');
    expect(body.message).toBe('Тело запроса не является корректным JSON');
    expect(JSON.stringify(body)).not.toMatch(/Unexpected|position|token/i);
  });

  it('неподдерживаемый тип тела — 415 без деталей', async () => {
    const instance = await makeApp();
    const res = await instance.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: '<login/>',
      headers: { 'content-type': 'application/xml', 'x-requested-with': 'XMLHttpRequest' },
    });

    expect(res.statusCode).toBe(415);
    expect(res.json()).toEqual({ code: 'unsupported_media_type', message: 'Поддерживается только application/json' });
  });

  it('слишком большое тело — 413', async () => {
    const instance = await makeApp();
    const res = await instance.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: 'x'.repeat(1_100_000),
      headers: { 'content-type': 'application/json', 'x-requested-with': 'XMLHttpRequest' },
    });

    expect(res.statusCode).toBe(413);
    expect(res.json()).toMatchObject({ code: 'payload_too_large' });
  });

  it('прочий 4xx не пробрасывает сырой message', async () => {
    const instance = await makeApp();
    const res = await instance.inject({ method: 'GET', url: '/api/_client-error' });

    expect(res.statusCode).toBe(400);
    const body = res.json() as { code: string; message: string };
    expect(body).toEqual({ code: 'bad_request', message: 'Некорректный запрос' });
    expect(JSON.stringify(body)).not.toContain('SELECT');
  });

  it('404 и 500 остаются единым форматом без внутренних деталей', async () => {
    const instance = await makeApp();
    const notFound = await instance.inject({ method: 'GET', url: '/api/_missing' });
    expect(notFound.statusCode).toBe(404);
    expect(notFound.json()).toMatchObject({ code: 'not_found' });

    const failure = await instance.inject({ method: 'GET', url: '/api/_server-error' });
    expect(failure.statusCode).toBe(500);
    expect(failure.json()).toEqual({ code: 'internal', message: 'Внутренняя ошибка сервера' });
    expect(JSON.stringify(failure.json())).not.toContain('secret');
  });
});
