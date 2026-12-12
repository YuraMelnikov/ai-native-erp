import type { FastifyPluginAsync } from 'fastify';
import { createIpRateLimiter } from '../../auth/lockout.js';
import { changePasswordRoutes } from './change-password.js';
import { loginRoutes } from './login.js';
import { logoutRoutes } from './logout.js';
import { meRoutes } from './me.js';

export const authRoutes: FastifyPluginAsync = async (app) => {
  // Лимитер живёт в рамках приложения: тесты и рестарт получают чистый счётчик.
  const ipLimiter = createIpRateLimiter();
  await app.register(loginRoutes, { ipLimiter });
  await app.register(logoutRoutes);
  await app.register(meRoutes);
  await app.register(changePasswordRoutes);
};
