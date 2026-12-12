import { changePasswordSchema } from '@erp/shared';
import type { FastifyPluginAsync } from 'fastify';
import { audit } from '../../audit.js';
import { hashPassword, verifyPassword } from '../../auth/password.js';
import { sendError, validationIssues } from '../../errors.js';

export const changePasswordRoutes: FastifyPluginAsync = async (app) => {
  app.post('/change-password', async (request, reply) => {
    const user = request.user;
    if (!user) return sendError(reply, 401, 'unauthorized', 'Требуется вход');

    const parsed = changePasswordSchema.safeParse(request.body);
    if (!parsed.success) {
      return sendError(reply, 400, 'validation', 'Проверьте поля формы', validationIssues(parsed.error));
    }

    const { currentPassword, newPassword } = parsed.data;
    const stored = await app.db.user.findUnique({
      where: { id: user.id },
      select: { passwordHash: true },
    });
    if (!stored) return sendError(reply, 401, 'unauthorized', 'Требуется вход');

    if (!(await verifyPassword(stored.passwordHash, currentPassword))) {
      return sendError(reply, 400, 'invalid_password', 'Текущий пароль неверен');
    }
    if (newPassword === currentPassword) {
      return sendError(reply, 400, 'password_same', 'Новый пароль должен отличаться от текущего');
    }

    const passwordHash = await hashPassword(newPassword);
    await app.db.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash, mustChangePassword: false },
      });
      await tx.session.deleteMany({ where: { userId: user.id, id: { not: user.sessionId } } });
      await audit(tx, {
        actorId: user.id,
        action: 'change_password',
        entity: 'user',
        entityId: user.id,
      });
    });

    return reply.code(204).send();
  });
};
