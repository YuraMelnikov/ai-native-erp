import { MODULES } from '@erp/shared';
import type { FastifyPluginAsync } from 'fastify';
import { requireAccess } from '../../access/require-access.js';
import { auditRoutes } from './audit.js';
import { departmentRoutes } from './departments.js';
import { roleRoutes } from './roles.js';
import { userRoutes } from './users.js';

export const adminRoutes: FastifyPluginAsync = async (app) => {
  app.get('/modules', { preHandler: requireAccess('admin', 'view') }, async () => ({
    modules: MODULES.map((module) => ({ key: module.key, title: module.title })),
  }));

  await app.register(departmentRoutes, { prefix: '/departments' });
  await app.register(roleRoutes, { prefix: '/roles' });
  await app.register(userRoutes, { prefix: '/users' });
  await app.register(auditRoutes, { prefix: '/audit' });
};
