import { hasAccess, type AccessLevel, type ModuleKey } from '@erp/shared';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { sendError } from '../errors.js';

/** Хук маршрута: 401 без входа, 403 без права или до смены временного пароля. */
export function requireAccess(moduleKey: ModuleKey, minLevel: AccessLevel) {
  return async function requireAccessHook(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const user = request.user;
    if (!user) {
      sendError(reply, 401, 'unauthorized', 'Требуется вход');
      return;
    }
    if (user.mustChangePassword) {
      sendError(reply, 403, 'must_change_password', 'Сначала смените временный пароль');
      return;
    }
    if (!hasAccess(user.levels, moduleKey, minLevel)) {
      sendError(reply, 403, 'forbidden', 'Недостаточно прав');
    }
  };
}
