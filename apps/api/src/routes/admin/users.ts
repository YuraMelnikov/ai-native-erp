import { userCreateSchema, userListQuerySchema, userUpdateSchema } from '@erp/shared';
import type { FastifyPluginAsync } from 'fastify';
import { requireAccess } from '../../access/require-access.js';
import { sendError, validationIssues } from '../../errors.js';
import { listUserSessions, revokeUserSessions } from '../../services/user-sessions.js';
import { createUser, listUsers, resetUserPassword, updateUser } from '../../services/users.js';
import { actorOf, paramId } from './context.js';

export const userRoutes: FastifyPluginAsync = async (app) => {
  app.get('/', { preHandler: requireAccess('admin', 'view') }, async (request, reply) => {
    const parsed = userListQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return sendError(reply, 400, 'validation', 'Проверьте параметры списка', validationIssues(parsed.error));
    }
    return reply.send(await listUsers(app.db, actorOf(request), parsed.data));
  });

  app.post('/', { preHandler: requireAccess('admin', 'edit') }, async (request, reply) => {
    const parsed = userCreateSchema.safeParse(request.body);
    if (!parsed.success) {
      return sendError(reply, 400, 'validation', 'Проверьте поля формы', validationIssues(parsed.error));
    }
    const result = await createUser(app.db, actorOf(request), parsed.data);
    return reply.code(201).send(result);
  });

  app.patch('/:id', { preHandler: requireAccess('admin', 'edit') }, async (request, reply) => {
    const id = paramId(request);
    const parsed = userUpdateSchema.safeParse(request.body);
    if (!parsed.success) {
      return sendError(reply, 400, 'validation', 'Проверьте поля формы', validationIssues(parsed.error));
    }
    const user = await updateUser(app.db, actorOf(request), id, parsed.data);
    return reply.send({ user });
  });

  app.post('/:id/reset-password', { preHandler: requireAccess('admin', 'edit') }, async (request, reply) => {
    const id = paramId(request);
    return reply.send(await resetUserPassword(app.db, actorOf(request), id));
  });

  app.get('/:id/sessions', { preHandler: requireAccess('admin', 'view') }, async (request, reply) => {
    const id = paramId(request);
    return reply.send({ sessions: await listUserSessions(app.db, id) });
  });

  app.delete('/:id/sessions', { preHandler: requireAccess('admin', 'edit') }, async (request, reply) => {
    const id = paramId(request);
    await revokeUserSessions(app.db, actorOf(request), id);
    return reply.code(204).send();
  });
};
