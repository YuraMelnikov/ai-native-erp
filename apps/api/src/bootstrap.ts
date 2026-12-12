import type { Db } from './db.js';
import { generateTempPassword, hashPassword } from './auth/password.js';
import { revokeAllForUser } from './auth/sessions.js';

export const BOOTSTRAP_ROLE_NAME = 'Администратор';

export interface BootstrapOptions {
  readonly login: string;
  readonly fullName?: string;
  readonly apply: boolean;
}

export type RoleBootstrapAction = 'create' | 'update' | 'reuse';

export type BootstrapResult =
  | { readonly status: 'already_admin'; readonly adminCount: number }
  | { readonly status: 'login_taken'; readonly login: string }
  | {
      readonly status: 'dry_run';
      readonly login: string;
      readonly roleAction: RoleBootstrapAction;
    }
  | {
      readonly status: 'created';
      readonly login: string;
      readonly userId: string;
      readonly roleId: string;
      readonly roleAction: RoleBootstrapAction;
      readonly temporaryPassword: string;
    };

export async function countActiveAdmins(db: Db): Promise<number> {
  const adminRoles = await db.role.findMany({
    where: { isActive: true, permissions: { some: { moduleKey: 'admin', level: 'full' } } },
    select: { id: true },
  });
  if (adminRoles.length === 0) return 0;

  return db.user.count({
    where: { isActive: true, roles: { some: { roleId: { in: adminRoles.map((role) => role.id) } } } },
  });
}

function roleActionFor(role: { isActive: boolean; permissions: Array<{ moduleKey: string; level: string }> } | null) {
  if (!role) return 'create' as const;
  const hasAdminFull = role.permissions.some((permission) => permission.moduleKey === 'admin' && permission.level === 'full');
  return role.isActive && hasAdminFull ? ('reuse' as const) : ('update' as const);
}

/** По умолчанию только проверка; изменения — при `apply: true` и только если админа ещё нет. */
export async function bootstrapAdmin(db: Db, options: BootstrapOptions): Promise<BootstrapResult> {
  const adminCount = await countActiveAdmins(db);
  if (adminCount > 0) return { status: 'already_admin', adminCount };

  const existingUser = await db.user.findUnique({ where: { login: options.login }, select: { id: true } });
  if (existingUser) return { status: 'login_taken', login: options.login };

  const existingRole = await db.role.findFirst({
    where: { name: BOOTSTRAP_ROLE_NAME },
    include: { permissions: true },
  });
  const roleAction = roleActionFor(existingRole);

  if (!options.apply) return { status: 'dry_run', login: options.login, roleAction };

  const temporaryPassword = generateTempPassword();
  const passwordHash = await hashPassword(temporaryPassword);

  const created = await db.$transaction(async (tx) => {
    let roleId: string;
    if (existingRole) {
      await tx.role.update({ where: { id: existingRole.id }, data: { isActive: true } });
      await tx.rolePermission.upsert({
        where: { roleId_moduleKey: { roleId: existingRole.id, moduleKey: 'admin' } },
        create: { roleId: existingRole.id, moduleKey: 'admin', level: 'full' },
        update: { level: 'full' },
      });
      roleId = existingRole.id;
    } else {
      const role = await tx.role.create({
        data: {
          name: BOOTSTRAP_ROLE_NAME,
          permissions: { create: { moduleKey: 'admin', level: 'full' } },
        },
      });
      roleId = role.id;
    }

    const user = await tx.user.create({
      data: {
        login: options.login,
        fullName: options.fullName ?? options.login,
        passwordHash,
        allDepartments: true,
        mustChangePassword: true,
        roles: { create: { roleId } },
      },
    });
    return { userId: user.id, roleId };
  });

  return {
    status: 'created',
    login: options.login,
    userId: created.userId,
    roleId: created.roleId,
    roleAction,
    temporaryPassword,
  };
}

export interface ResetPasswordOptions {
  readonly login: string;
  readonly apply: boolean;
}

export type ResetPasswordResult =
  | { readonly status: 'user_not_found'; readonly login: string }
  | {
      readonly status: 'dry_run';
      readonly login: string;
      readonly userId: string;
      readonly isActive: boolean;
      readonly sessionCount: number;
    }
  | {
      readonly status: 'reset';
      readonly login: string;
      readonly userId: string;
      readonly isActive: boolean;
      readonly revokedSessions: number;
      readonly temporaryPassword: string;
    };

/**
 * CLI-сброс, когда первый админ уже создан, а пароль потерян: выдаёт новый временный
 * и завершает прежние сессии. Пароль в БД — только хеш, восстановить старый нельзя.
 */
export async function resetPasswordByLogin(
  db: Db,
  options: ResetPasswordOptions,
): Promise<ResetPasswordResult> {
  const user = await db.user.findUnique({
    where: { login: options.login },
    select: { id: true, isActive: true, _count: { select: { sessions: true } } },
  });
  if (!user) return { status: 'user_not_found', login: options.login };

  if (!options.apply) {
    return {
      status: 'dry_run',
      login: options.login,
      userId: user.id,
      isActive: user.isActive,
      sessionCount: user._count.sessions,
    };
  }

  const temporaryPassword = generateTempPassword();
  const passwordHash = await hashPassword(temporaryPassword);
  await db.user.update({
    where: { id: user.id },
    data: { passwordHash, mustChangePassword: true },
  });
  const revokedSessions = await revokeAllForUser(db, user.id);

  return {
    status: 'reset',
    login: options.login,
    userId: user.id,
    isActive: user.isActive,
    revokedSessions,
    temporaryPassword,
  };
}
