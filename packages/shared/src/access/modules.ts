import { z } from 'zod';

// Новый модуль ERP = одна строка в MODULE_KEYS и MODULES. Из реестра строятся
// zod-схема, матрица прав и меню, поэтому другие места править не нужно.
export const MODULE_KEYS = ['admin', 'technologist'] as const;

export type ModuleKey = (typeof MODULE_KEYS)[number];

export interface ModuleDefinition {
  readonly key: ModuleKey;
  readonly title: string;
  /** Первая страница модуля — на неё ведёт пункт меню и карточка на главной. */
  readonly href: string;
}

export const MODULES = [
  { key: 'admin', title: 'Администрирование', href: '/admin/users' },
  { key: 'technologist', title: 'Технолог', href: '/technologist' },
] as const satisfies readonly ModuleDefinition[];

export const moduleKeySchema = z.enum(MODULE_KEYS);

export function isModuleKey(value: string): value is ModuleKey {
  return moduleKeySchema.safeParse(value).success;
}

/** Название модуля для сообщений и UI; ключ вне реестра показывается как есть. */
export function moduleTitle(key: string): string {
  return MODULES.find((module) => module.key === key)?.title ?? key;
}
