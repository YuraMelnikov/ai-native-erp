import type { FastifyInstance } from 'fastify';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Дешёвая защита от CSRF вместе с SameSite=Lax: изменяющий запрос обязан нести
 * заголовок, который нельзя отправить cross-origin формой.
 */
export function csrfPlugin(app: FastifyInstance): void {
  app.addHook('onRequest', async (request, reply) => {
    if (!MUTATING_METHODS.has(request.method)) return;
    if (request.headers['x-requested-with'] === 'XMLHttpRequest') return;
    return reply.code(403).send({
      code: 'csrf',
      message: 'Изменяющий запрос должен содержать заголовок X-Requested-With: XMLHttpRequest',
    });
  });
}
