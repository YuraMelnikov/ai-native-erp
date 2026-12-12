import { idSchema, roleCreateSchema, roleUpdateSchema } from '@erp/shared';
import type { FastifyPluginAsync } from 'fastify';
import { requireAccess } from '../../access/require-access.js';
import { sendError, validationIssues } from '../../errors.js';
import { createRole, listRoles, updateRole } from '../../services/roles.js';
import { actorOf } from './context.js';

export const roleRoutes: FastifyPluginAsync = async (app) => {
  app.get('/', { preHandler: requireAccess('admin', 'view') }, async (request) => ({
    roles: await listRoles(app.db, actorOf(request).levels),
  }));

  app.post('/', { preHandler: requireAccess('admin', 'edit') }, async (request, reply) => {
    const parsed = roleCreateSchema.safeParse(request.body);
    if (!parsed.success) {
      return sendError(reply, 400, 'validation', 'Проверьте поля формы', validationIssues(parsed.error));
    }
    const actor = actorOf(request);
    const role = await createRole(app.db, actor.id, actor.levels, parsed.data);
    return reply.code(201).send({ role });
  });

  app.patch('/:id', { preHandler: requireAccess('admin', 'edit') }, async (request, reply) => {
    const id = idSchema.safeParse((request.params as { id?: string }).id);
    if (!id.success) {
      return sendError(reply, 400, 'validation', 'Проверьте поля формы', [
        { path: 'id', message: 'Некорректный идентификатор' },
      ]);
    }
    const parsed = roleUpdateSchema.safeParse(request.body);
    if (!parsed.success) {
      return sendError(reply, 400, 'validation', 'Проверьте поля формы', validationIssues(parsed.error));
    }
    const actor = actorOf(request);
    const role = await updateRole(app.db, actor.id, actor.levels, id.data, parsed.data);
    return reply.send({ role });
  });
};
