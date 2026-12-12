import type { FastifyPluginAsync } from 'fastify';
import { departmentRoutes } from './departments.js';

export const adminRoutes: FastifyPluginAsync = async (app) => {
  await app.register(departmentRoutes, { prefix: '/departments' });
};
