import { compareLevels, maxLevel, type AccessLevel } from './levels.js';
import { MODULES, isModuleKey, type ModuleKey } from './modules.js';

export interface RolePermission {
  readonly moduleKey: string;
  readonly level: AccessLevel;
}

export interface ActorRole {
  readonly isActive: boolean;
  readonly permissions: readonly RolePermission[];
}

export type AccessLevels = Readonly<Record<ModuleKey, AccessLevel>>;

/** Максимальный уровень по активным ролям; неактивные роли и ключи вне реестра не учитываются. */
export function effectiveLevel(roles: readonly ActorRole[], moduleKey: ModuleKey): AccessLevel {
  if (!isModuleKey(moduleKey)) return 'none';

  return roles.reduce<AccessLevel>((level, role) => {
    if (!role.isActive) return level;
    for (const permission of role.permissions) {
      if (permission.moduleKey === moduleKey) level = maxLevel(level, permission.level);
    }
    return level;
  }, 'none');
}

/** Карта «модуль → итоговый уровень» — для UI и расчёта доступных действий. */
export function effectiveLevels(roles: readonly ActorRole[]): AccessLevels {
  return Object.fromEntries(MODULES.map((module) => [module.key, effectiveLevel(roles, module.key)])) as AccessLevels;
}

export function hasAccess(levels: AccessLevels, moduleKey: ModuleKey, minLevel: AccessLevel): boolean {
  if (!isModuleKey(moduleKey)) return false;
  return compareLevels(levels[moduleKey] ?? 'none', minLevel) >= 0;
}
