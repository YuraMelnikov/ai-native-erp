import { MODULE_KEYS, type AccessLevel, type AccessLevels, type ModuleKey } from '@erp/shared';
import type { ModuleAccess } from './types';

/**
 * Карта «модуль → уровень» из ответа /auth/me. Модули, которых нет в ответе, считаются `none`:
 * это защищает расчёт прав от undefined, если список модулей придёт неполным.
 */
export function levelsOf(modules: readonly ModuleAccess[]): AccessLevels {
  const levels = Object.fromEntries(MODULE_KEYS.map((key) => [key, 'none'])) as Record<ModuleKey, AccessLevel>;
  for (const entry of modules) levels[entry.key] = entry.level;
  return levels;
}
