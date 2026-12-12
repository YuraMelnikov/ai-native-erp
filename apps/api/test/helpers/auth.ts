import type { AccessLevel } from '@erp/shared';
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { buildApp } from '../../src/app.js';
import type { AppConfig } from '../../src/config.js';
import type { Db } from '../../src/db.js';
import { hashPassword } from '../../src/auth/password.js';

export const TEST_PASSWORD = 'StrongPass1!';

export const testConfig: AppConfig = {
  NODE_ENV: 'test',
  API_HOST: '127.0.0.1',
  API_PORT: 3001,
  LOG_LEVEL: 'info',
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
};

export async function createAuthApp(db: Db): Promise<FastifyInstance> {
  const app = buildApp(testConfig, { db });
  await app.ready();
  return app;
}

export interface SeedUserOptions {
  readonly login?: string;
  readonly password?: string;
  readonly isActive?: boolean;
  readonly mustChangePassword?: boolean;
  readonly adminLevel?: AccessLevel;
  readonly passwordHash?: string;
  readonly departmentIds?: readonly string[];
}

export async function seedUser(
  db: Db,
  options: SeedUserOptions = {},
): Promise<{ userId: string; password: string }> {
  const password = options.password ?? TEST_PASSWORD;
  const login = options.login ?? 'ivan';
  const role = await db.role.create({
    data: {
      name: `Администратор-${login}`,
      permissions: { create: { moduleKey: 'admin', level: options.adminLevel ?? 'full' } },
    },
  });
  const user = await db.user.create({
    data: {
      login,
      fullName: 'Иван',
      passwordHash: options.passwordHash ?? (await hashPassword(password)),
      isActive: options.isActive ?? true,
      mustChangePassword: options.mustChangePassword ?? true,
      roles: { create: { roleId: role.id } },
      departments:
        options.departmentIds && options.departmentIds.length > 0
          ? { create: options.departmentIds.map((departmentId) => ({ departmentId })) }
          : undefined,
    },
  });
  return { userId: user.id, password };
}

export function cookieOf(response: LightMyRequestResponse): string {
  const header = response.headers['set-cookie'];
  const raw = Array.isArray(header) ? header[0] : header;
  if (typeof raw !== 'string') throw new Error('Ответ не содержит Set-Cookie');
  return raw.split(';')[0] as string;
}

export function loginRequest(
  app: FastifyInstance,
  payload: Record<string, unknown>,
  headers: Record<string, string> = {},
): Promise<LightMyRequestResponse> {
  return app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload,
    headers: { 'x-requested-with': 'XMLHttpRequest', ...headers },
  });
}
