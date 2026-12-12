import type { AccessLevels, RolePermission } from './effective-level.js';
import { compareLevels, maxLevel, type AccessLevel } from './levels.js';
import { isModuleKey } from './modules.js';
import { permit, type Permit } from './permit.js';

export type RoleChangeViolation = 'insufficient_level' | 'role_too_high' | 'escalation';

export const ROLE_CHANGE_MESSAGES: Record<RoleChangeViolation, string> = {
  insufficient_level: 'Недостаточно прав для изменения ролей',
  role_too_high:
    'Ролью с равным или более высоким уровнем admin может управлять только администратор с admin: full',
  escalation: 'Нельзя выдать роли право выше собственного уровня',
};

export interface RoleChangeIssue {
  readonly code: RoleChangeViolation;
  readonly message: string;
}

export interface RoleActions {
  readonly edit: Permit;
  readonly deactivate: Permit;
}

function adminLevel(permissions: readonly RolePermission[]): AccessLevel {
  return permissions.reduce<AccessLevel>(
    (level, permission) => (permission.moduleKey === 'admin' ? maxLevel(level, permission.level) : level),
    'none',
  );
}

/**
 * Проверка правки роли: не-full админ не управляет ролями своего уровня и выше
 * и не может выдать роли право выше собственного (иначе — повышение привилегий).
 */
export function checkRoleChange(
  actorLevels: AccessLevels,
  currentPermissions: readonly RolePermission[],
  change: { readonly permissions: readonly RolePermission[] },
): RoleChangeIssue[] {
  const violations = new Set<RoleChangeViolation>();
  const actorIsFull = compareLevels(actorLevels.admin, 'full') >= 0;

  if (compareLevels(actorLevels.admin, 'edit') < 0) {
    violations.add('insufficient_level');
  } else if (!actorIsFull) {
    if (compareLevels(adminLevel(currentPermissions), 'edit') >= 0) violations.add('role_too_high');

    for (const permission of change.permissions) {
      if (!isPermissionAssignable(actorLevels, permission.moduleKey, permission.level)) {
        violations.add('escalation');
      }
    }
  }

  return [...violations].map((code) => ({ code, message: ROLE_CHANGE_MESSAGES[code] }));
}

/**
 * Может ли актор выдать роли право `level` по модулю `moduleKey`. Одно правило эскалации на сервер
 * и на матрицу прав: full-админ не ограничен, остальные — не выше своего уровня по модулю и не
 * `admin: edit/full` (иначе повышение привилегий). Модуль вне реестра — нельзя.
 */
export function isPermissionAssignable(
  actorLevels: AccessLevels,
  moduleKey: string,
  level: AccessLevel,
): boolean {
  if (compareLevels(actorLevels.admin, 'full') >= 0) return true;
  if (!isModuleKey(moduleKey)) return false;
  if (compareLevels(actorLevels.admin, 'edit') < 0) return false;
  if (compareLevels(level, actorLevels[moduleKey]) > 0) return false;
  if (moduleKey === 'admin' && compareLevels(level, 'edit') >= 0) return false;
  return true;
}

export function roleActions(actorLevels: AccessLevels, permissions: readonly RolePermission[]): RoleActions {
  const manage = permit(checkRoleChange(actorLevels, permissions, { permissions }));
  return { edit: manage, deactivate: manage };
}
