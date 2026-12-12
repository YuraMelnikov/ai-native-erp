import type { RolePermission } from './effective-level.js';

export interface GuardRole {
  readonly id: string;
  readonly isActive: boolean;
  readonly permissions: readonly RolePermission[];
}

export interface GuardUser {
  readonly id: string;
  readonly isActive: boolean;
  readonly roleIds: readonly string[];
}

export interface GuardState {
  readonly actorId: string;
  readonly users: readonly GuardUser[];
  readonly roles: readonly GuardRole[];
}

export type AdminGuardChange =
  | {
      readonly kind: 'user';
      readonly userId: string;
      readonly isActive?: boolean;
      readonly roleIds?: readonly string[];
    }
  | {
      readonly kind: 'role';
      readonly roleId: string;
      readonly isActive?: boolean;
      readonly permissions?: readonly RolePermission[];
    };

export type AdminGuardViolation = 'self_deactivate' | 'self_remove_admin' | 'last_admin_user' | 'last_admin_role';

export const ADMIN_GUARD_MESSAGES: Record<AdminGuardViolation, string> = {
  self_deactivate: 'Нельзя деактивировать собственную учётную запись',
  self_remove_admin: 'Нельзя снять с себя право admin: full',
  last_admin_user: 'Нельзя оставить систему без администратора: admin: full есть только у этого пользователя',
  last_admin_role: 'Нельзя оставить систему без роли с admin: full',
};

export interface AdminGuardIssue {
  readonly code: AdminGuardViolation;
  readonly message: string;
}

function grantsAdminFull(role: GuardRole): boolean {
  return (
    role.isActive && role.permissions.some((permission) => permission.moduleKey === 'admin' && permission.level === 'full')
  );
}

function adminFullRoleIds(state: GuardState): Set<string> {
  return new Set(state.roles.filter(grantsAdminFull).map((role) => role.id));
}

function adminFullUserIds(state: GuardState, roleIds: Set<string>): Set<string> {
  return new Set(
    state.users
      .filter((user) => user.isActive && user.roleIds.some((roleId) => roleIds.has(roleId)))
      .map((user) => user.id),
  );
}

function applyChange(state: GuardState, change: AdminGuardChange): GuardState {
  if (change.kind === 'user') {
    return {
      ...state,
      users: state.users.map((user) =>
        user.id === change.userId
          ? { ...user, isActive: change.isActive ?? user.isActive, roleIds: change.roleIds ?? user.roleIds }
          : user,
      ),
    };
  }

  return {
    ...state,
    roles: state.roles.map((role) =>
      role.id === change.roleId
        ? {
            ...role,
            isActive: change.isActive ?? role.isActive,
            permissions: change.permissions ?? role.permissions,
          }
        : role,
    ),
  };
}

/**
 * Защита от «запирания» системы (ТЗ §8): нельзя остаться без активного пользователя
 * и без активной роли с `admin: full`, нельзя снять это право с себя. Проверяет
 * изменение на копии состояния, поэтому вызывается до записи в БД.
 */
export function checkAdminGuard(state: GuardState, change: AdminGuardChange): AdminGuardIssue[] {
  const after = applyChange(state, change);
  const beforeRoleIds = adminFullRoleIds(state);
  const afterRoleIds = adminFullRoleIds(after);
  const beforeAdmins = adminFullUserIds(state, beforeRoleIds);
  const afterAdmins = adminFullUserIds(after, afterRoleIds);

  const violations = new Set<AdminGuardViolation>();

  if (change.kind === 'user' && change.userId === state.actorId && change.isActive === false) {
    violations.add('self_deactivate');
  }

  const touchesRoles = change.kind === 'role' || (change.kind === 'user' && change.roleIds !== undefined);
  if (touchesRoles && beforeAdmins.has(state.actorId) && !afterAdmins.has(state.actorId)) {
    violations.add('self_remove_admin');
  }

  if (beforeAdmins.size > 0 && afterAdmins.size === 0) violations.add('last_admin_user');
  if (beforeRoleIds.size > 0 && afterRoleIds.size === 0) violations.add('last_admin_role');

  return [...violations].map((code) => ({ code, message: ADMIN_GUARD_MESSAGES[code] }));
}
