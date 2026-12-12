import { createHash, randomBytes } from 'node:crypto';
import { effectiveLevels, sessionExpiresAt, visibleDepartmentIds, type AccessLevels } from '@erp/shared';
import type { Db } from '../db.js';

export const SESSION_COOKIE = 'erp_session';
export const SESSION_TOUCH_INTERVAL_MS = 5 * 60 * 1000;

export interface CreateSessionInput {
  readonly userId: string;
  readonly remember: boolean;
  readonly userAgent?: string | null;
}

export interface CreatedSession {
  readonly token: string;
  readonly sessionId: string;
  readonly expiresAt: Date;
}

export interface SessionUser {
  readonly id: string;
  readonly login: string;
  readonly fullName: string;
  readonly mustChangePassword: boolean;
  readonly allDepartments: boolean;
  readonly levels: AccessLevels;
  readonly departmentIds: readonly string[];
  /** Подразделения с потомками; `null` — ограничения нет (`allDepartments`). */
  readonly departmentScope: readonly string[] | null;
  readonly sessionId: string;
  readonly remember: boolean;
  readonly expiresAt: Date;
  readonly lastSeenAt: Date;
}

/** В БД лежит только SHA-256 токена: утечка таблицы не даёт войти. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export async function createSession(
  db: Db,
  input: CreateSessionInput,
  now: Date = new Date(),
): Promise<CreatedSession> {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = sessionExpiresAt(now, input.remember);
  const session = await db.session.create({
    data: {
      userId: input.userId,
      tokenHash: hashToken(token),
      userAgent: input.userAgent?.slice(0, 500) ?? null,
      remember: input.remember,
      expiresAt,
      lastSeenAt: now,
    },
  });

  return { token, sessionId: session.id, expiresAt };
}

export async function resolveSession(db: Db, token: string, now: Date = new Date()): Promise<SessionUser | null> {
  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      user: {
        include: {
          departments: { select: { departmentId: true } },
          roles: { include: { role: { include: { permissions: true } } } },
        },
      },
    },
  });

  if (!session || session.expiresAt.getTime() <= now.getTime() || !session.user.isActive) return null;

  const assignedDepartmentIds = session.user.departments.map((department) => department.departmentId);
  const departmentTree = await db.department.findMany({ select: { id: true, parentId: true } });
  const scope = visibleDepartmentIds(departmentTree, assignedDepartmentIds, session.user.allDepartments);

  const roles = session.user.roles.map((userRole) => ({
    isActive: userRole.role.isActive,
    permissions: userRole.role.permissions.map((permission) => ({
      moduleKey: permission.moduleKey,
      level: permission.level,
    })),
  }));

  return {
    id: session.user.id,
    login: session.user.login,
    fullName: session.user.fullName,
    mustChangePassword: session.user.mustChangePassword,
    allDepartments: session.user.allDepartments,
    levels: effectiveLevels(roles),
    departmentIds: assignedDepartmentIds,
    departmentScope: scope ? [...scope] : null,
    sessionId: session.id,
    remember: session.remember,
    expiresAt: session.expiresAt,
    lastSeenAt: session.lastSeenAt,
  };
}

/** Продление скользящего срока; updateMany не падает, если сессию уже отозвали. */
export async function touchSession(
  db: Db,
  sessionId: string,
  remember: boolean,
  now: Date = new Date(),
): Promise<Date> {
  const expiresAt = sessionExpiresAt(now, remember);
  await db.session.updateMany({ where: { id: sessionId }, data: { lastSeenAt: now, expiresAt } });
  return expiresAt;
}

export async function revokeSession(db: Db, token: string): Promise<boolean> {
  const result = await db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  return result.count > 0;
}

export async function revokeAllForUser(db: Db, userId: string, exceptSessionId?: string): Promise<number> {
  const result = await db.session.deleteMany({
    where: { userId, ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}) },
  });
  return result.count;
}
