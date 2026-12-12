import { checkUserChange } from '@erp/shared';
import type { SessionUser } from '../auth/sessions.js';
import { audit } from '../audit.js';
import type { Db } from '../db.js';
import { AppError } from '../errors.js';
import { forbiddenChange } from './user-errors.js';
import { levelsOfRoles } from './users.js';

export interface SessionView {
  readonly id: string;
  readonly userAgent: string | null;
  readonly remember: boolean;
  readonly createdAt: string;
  readonly lastSeenAt: string;
  readonly expiresAt: string;
}

export async function listUserSessions(db: Db, id: string): Promise<SessionView[]> {
  const target = await db.user.findUnique({ where: { id }, select: { id: true } });
  if (!target) throw new AppError(404, 'not_found', 'Пользователь не найден');

  const sessions = await db.session.findMany({
    where: { userId: id },
    orderBy: { createdAt: 'desc' },
    select: { id: true, userAgent: true, remember: true, createdAt: true, lastSeenAt: true, expiresAt: true },
  });

  return sessions.map((session) => ({
    id: session.id,
    userAgent: session.userAgent,
    remember: session.remember,
    createdAt: session.createdAt.toISOString(),
    lastSeenAt: session.lastSeenAt.toISOString(),
    expiresAt: session.expiresAt.toISOString(),
  }));
}

export async function revokeUserSessions(db: Db, actor: SessionUser, id: string): Promise<number> {
  const target = await db.user.findUnique({
    where: { id },
    include: { roles: { include: { role: { include: { permissions: true } } } } },
  });
  if (!target) throw new AppError(404, 'not_found', 'Пользователь не найден');

  const levels = levelsOfRoles(
    target.roles.map((userRole) => ({
      isActive: userRole.role.isActive,
      permissions: userRole.role.permissions.map((permission) => ({
        moduleKey: permission.moduleKey,
        level: permission.level,
      })),
    })),
  );
  const violations = checkUserChange(actor, { id, levels }, 'sessions');
  if (violations.length > 0) throw forbiddenChange(violations);

  return db.$transaction(async (tx) => {
    const deleted = await tx.session.deleteMany({ where: { userId: id } });
    await audit(tx, {
      actorId: actor.id,
      action: 'revoke_sessions',
      entity: 'user',
      entityId: id,
      after: { sessionsRevoked: deleted.count },
    });
    return deleted.count;
  });
}
