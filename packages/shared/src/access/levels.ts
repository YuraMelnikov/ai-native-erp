import { z } from 'zod';

export const ACCESS_LEVELS = ['none', 'view', 'edit', 'full'] as const;

export type AccessLevel = (typeof ACCESS_LEVELS)[number];

export const accessLevelSchema = z.enum(ACCESS_LEVELS);

/** Подписи уровней для UI и сообщений — один источник, чтобы матрица прав и журнал не расходились. */
export const ACCESS_LEVEL_TITLES: Record<AccessLevel, string> = {
  none: 'Нет доступа',
  view: 'Просмотр',
  edit: 'Изменение',
  full: 'Полный',
};

// Ранги заданы явно, чтобы порядок ACCESS_LEVELS можно было менять для UI без смены семантики.
const LEVEL_RANK: Record<AccessLevel, number> = { none: 0, view: 1, edit: 2, full: 3 };

/** > 0 — `a` выше `b`; 0 — равны; < 0 — `a` ниже `b`. */
export function compareLevels(a: AccessLevel, b: AccessLevel): number {
  return LEVEL_RANK[a] - LEVEL_RANK[b];
}

export function maxLevel(a: AccessLevel, b: AccessLevel): AccessLevel {
  return compareLevels(a, b) >= 0 ? a : b;
}
