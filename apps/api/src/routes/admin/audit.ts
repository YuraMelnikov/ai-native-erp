import { auditQuerySchema } from '@erp/shared';
import type { FastifyPluginAsync } from 'fastify';
import { requireAccess } from '../../access/require-access.js';
import { sendError, validationIssues } from '../../errors.js';
import { listAuditEvents } from '../../services/audit-log.js';

export const auditRoutes: FastifyPluginAsync = async (app) => {
  app.get('/', { preHandler: requireAccess('admin', 'full') }, async (request, reply) => {
    const parsed = auditQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return sendError(reply, 400, 'validation', 'Проверьте параметры фильтра', validationIssues(parsed.error));
    }
    return reply.send(await listAuditEvents(app.db, parsed.data));
  });
};
