import { describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import type { AppConfig } from '../src/config.js';
import type { Db } from '../src/db.js';

const baseConfig: AppConfig = {
  NODE_ENV: 'test',
  API_HOST: '127.0.0.1',
  API_PORT: 3001,
  LOG_LEVEL: 'info',
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
};

function fakeDb(): Db {
  return { $disconnect: async () => {} } as unknown as Db;
}

async function headers(config: AppConfig): Promise<Record<string, unknown>> {
  const app = buildApp(config, { db: fakeDb() });
  await app.ready();
  const response = await app.inject({ method: 'GET', url: '/api/health' });
  const result = { ...response.headers };
  await app.close();
  return result;
}

describe('helmet: заголовки защиты API', () => {
  it('запрещает встраивание и MIME-sniffing', async () => {
    const result = await headers(baseConfig);
    expect(result['x-frame-options']).toBe('DENY');
    expect(result['x-content-type-options']).toBe('nosniff');
    expect(result['referrer-policy']).toBe('no-referrer');
    expect(String(result['content-security-policy'])).toContain("frame-ancestors 'none'");
  });

  it('не ставит HSTS в тестовом окружении и ставит в production', async () => {
    expect((await headers(baseConfig))['strict-transport-security']).toBeUndefined();
    const production = await headers({ ...baseConfig, NODE_ENV: 'production' });
    expect(String(production['strict-transport-security'])).toContain('max-age=31536000');
  });
});
