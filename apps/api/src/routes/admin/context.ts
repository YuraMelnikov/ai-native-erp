import { idSchema } from '@erp/shared';
import type { FastifyRequest } from 'fastify';
import { AppError } from '../../errors.js';
import type { SessionUser } from '../../auth/sessions.js';

/** После requireAccess пользователь гарантирован; ошибка — на всякий случай. */
export function actorOf(request: FastifyRequest): SessionUser {
  const user = request.user;
  if (!user) throw new AppError(401, 'unauthorized', 'Требуется вход');
  return user;
}

export function paramId(request: FastifyRequest): string {
  const parsed = idSchema.safeParse((request.params as { id?: string }).id);
  if (!parsed.success) {
    throw new AppError(400, 'validation', 'Некорректный идентификатор', [
      { path: 'id', message: 'Некорректный идентификатор' },
    ]);
  }
  return parsed.data;
}
