import type { FastifyRequest } from 'fastify';
import { AppError } from '../../errors.js';
import type { SessionUser } from '../../auth/sessions.js';

/** После requireAccess пользователь гарантирован; ошибка — на всякий случай. */
export function actorOf(request: FastifyRequest): SessionUser {
  const user = request.user;
  if (!user) throw new AppError(401, 'unauthorized', 'Требуется вход');
  return user;
}
