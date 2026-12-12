import type { FastifyPluginAsync } from 'fastify';
import { clearSessionCookie } from '../../auth/plugin.js';
import { revokeSession } from '../../auth/sessions.js';

export const logoutRoutes: FastifyPluginAsync = async (app) => {
  app.post('/logout', async (request, reply) => {
    if (request.sessionToken) await revokeSession(app.db, request.sessionToken);
    clearSessionCookie(reply, app.config);
    return reply.code(204).send();
  });
};
