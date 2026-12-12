import { z } from 'zod';

// Новый модуль ERP = одна строка в MODULE_KEYS и MODULES. Из реестра строятся
// zod-схема, матрица прав и меню, поэтому другие места править не нужно.
export const MODULE_KEYS = ['admin'] as const;

export type ModuleKey = (typeof MODULE_KEYS)[number];

export interface ModuleDefinition {
  readonly key: ModuleKey;
  readonly title: string;
}

export const MODULES = [
  { key: 'admin', title: 'Администрирование' },
] as const satisfies readonly ModuleDefinition[];

export const moduleKeySchema = z.enum(MODULE_KEYS);

export function isModuleKey(value: string): value is ModuleKey {
  return moduleKeySchema.safeParse(value).success;
}
