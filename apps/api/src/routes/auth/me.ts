import type { FastifyPluginAsync } from 'fastify';
import { sendError } from '../../errors.js';
import { modulesView, userView } from './present.js';

export const meRoutes: FastifyPluginAsync = async (app) => {
  app.get('/me', async (request, reply) => {
    const user = request.user;
    if (!user) return sendError(reply, 401, 'unauthorized', 'Требуется вход');
    return reply.send({ user: userView(user), modules: modulesView(user.levels) });
  });
};
