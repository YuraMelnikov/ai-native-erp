import { effectiveLevels, loginSchema } from '@erp/shared';
import type { FastifyPluginAsync } from 'fastify';
import { hashPassword, needsRehash, verifyDummy, verifyPassword } from '../../auth/password.js';
import { createSession } from '../../auth/sessions.js';
import { setSessionCookie } from '../../auth/plugin.js';
import { isLoginLocked, recordLoginAttempt, type IpRateLimiter } from '../../auth/lockout.js';
import { sendError, validationIssues } from '../../errors.js';
import { modulesView, userView } from './present.js';

export interface LoginRoutesOptions {
  readonly ipLimiter: IpRateLimiter;
}

export const loginRoutes: FastifyPluginAsync<LoginRoutesOptions> = async (app, options) => {
  app.post('/login', async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      return sendError(reply, 400, 'validation', 'Проверьте поля формы', validationIssues(parsed.error));
    }

    const { login, password, remember } = parsed.data;
    const ip = request.ip;
    const now = new Date();
    if (!(await options.ipLimiter.checkAndHit(ip, now))) {
      return sendError(reply, 429, 'rate_limited', 'Слишком много попыток входа. Повторите позже');
    }

    if (await isLoginLocked(app.db, login, now)) {
      return sendError(reply, 429, 'login_locked', 'Слишком много неудачных попыток. Попробуйте через 15 минут');
    }

    const user = await app.db.user.findUnique({
      where: { login },
      include: {
        departments: { select: { departmentId: true } },
        roles: { include: { role: { include: { permissions: true } } } },
      },
    });

    // Для несуществующего логина тратим столько же времени, сколько на реального пользователя.
    const passwordOk = user ? await verifyPassword(user.passwordHash, password) : await verifyDummy(password);
    if (!user || !user.isActive || !passwordOk) {
      await recordLoginAttempt(app.db, { login, ip, success: false }, now);
      return sendError(reply, 401, 'invalid_credentials', 'Неверный логин или пароль');
    }

    const levels = effectiveLevels(
      user.roles.map((userRole) => ({
        isActive: userRole.role.isActive,
        permissions: userRole.role.permissions.map((permission) => ({
          moduleKey: permission.moduleKey,
          level: permission.level,
        })),
      })),
    );

    const passwordHash = needsRehash(user.passwordHash) ? await hashPassword(password) : user.passwordHash;
    await app.db.user.update({ where: { id: user.id }, data: { lastLoginAt: now, passwordHash } });

    const session = await createSession(
      app.db,
      { userId: user.id, remember: remember ?? false, userAgent: request.headers['user-agent'] ?? null },
      now,
    );
    setSessionCookie(reply, session.token, session.expiresAt, app.config);
    await recordLoginAttempt(app.db, { login, ip, success: true }, now);

    return reply.send({
      user: userView({ ...user, departmentIds: user.departments.map((department) => department.departmentId) }),
      modules: modulesView(levels),
    });
  });
};
