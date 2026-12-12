import type { FastifyPluginAsync } from 'fastify';
import { createIpRateLimiter } from '../../auth/lockout.js';
import { changePasswordRoutes } from './change-password.js';
import { loginRoutes } from './login.js';
import { logoutRoutes } from './logout.js';
import { meRoutes } from './me.js';

export const authRoutes: FastifyPluginAsync = async (app) => {
  // Счётчик IP общий через login_attempts: не сбрасывается рестартом и виден всем инстансам.
  const ipLimiter = createIpRateLimiter(app.db);
  await app.register(loginRoutes, { ipLimiter });
  await app.register(logoutRoutes);
  await app.register(meRoutes);
  await app.register(changePasswordRoutes);
};
