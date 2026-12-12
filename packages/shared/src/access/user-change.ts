import { ADMIN_GUARD_MESSAGES } from './admin-guard.js';
import type { AccessLevels } from './effective-level.js';
import { compareLevels } from './levels.js';

export interface AccessUser {
  readonly id: string;
  readonly levels: AccessLevels;
}

export type UserChangeKind =
  | 'profile'
  | 'roles'
  | 'departments'
  | 'allDepartments'
  | 'resetPassword'
  | 'activate'
  | 'deactivate'
  | 'sessions';

export type UserChangeViolation =
  | 'insufficient_level'
  | 'self_roles'
  | 'self_departments'
  | 'self_deactivate'
  | 'target_too_high';

export const USER_CHANGE_MESSAGES: Record<UserChangeViolation, string> = {
  insufficient_level: 'Недостаточно прав для изменения пользователей',
  self_roles: 'Нельзя менять собственные роли',
  self_departments: 'Нельзя менять собственные подразделения и флаг «Все подразделения»',
  self_deactivate: ADMIN_GUARD_MESSAGES.self_deactivate,
  target_too_high: 'Изменять этого пользователя может только администратор с уровнем admin: full',
};

export interface UserChangeIssue {
  readonly code: UserChangeViolation;
  readonly message: string;
}

/** Цель не ниже актора: правило «над равными и выше — только admin: full» (ТЗ §8). */
export function isTargetStronger(actor: AccessUser, target: AccessUser): boolean {
  return compareLevels(target.levels.admin, actor.levels.admin) >= 0;
}

/** Почему актор не может выполнить изменение; пустой список — можно. Все нарушения сразу. */
export function checkUserChange(actor: AccessUser, target: AccessUser, kind: UserChangeKind): UserChangeIssue[] {
  const violations: UserChangeViolation[] = [];

  if (compareLevels(actor.levels.admin, 'edit') < 0) {
    violations.push('insufficient_level');
  } else if (actor.id === target.id) {
    if (kind === 'roles') violations.push('self_roles');
    if (kind === 'departments' || kind === 'allDepartments') violations.push('self_departments');
    if (kind === 'deactivate') violations.push('self_deactivate');
  } else if (compareLevels(actor.levels.admin, 'full') < 0 && isTargetStronger(actor, target)) {
    violations.push('target_too_high');
  }

  return violations.map((code) => ({ code, message: USER_CHANGE_MESSAGES[code] }));
}
