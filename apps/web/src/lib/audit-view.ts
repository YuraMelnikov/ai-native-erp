import { AUDIT_ACTION_TITLES } from '@erp/shared';

export interface FieldChange {
  key: string;
  before: unknown;
  after: unknown;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
// Меняются при любой правке и ничего не говорят человеку, читающему журнал.
const SERVICE_KEYS = new Set(['updatedAt', 'createdAt']);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** «Было/стало» по полям: только изменившиеся. before = null — создание, все поля новые. */
export function changedFields(before: unknown, after: unknown): FieldChange[] {
  if (!isRecord(before ?? {}) || !isRecord(after ?? {})) {
    return same(before, after) ? [] : [{ key: 'значение', before: before ?? undefined, after: after ?? undefined }];
  }
  const b = (before ?? {}) as Record<string, unknown>;
  const a = (after ?? {}) as Record<string, unknown>;
  const keys = [...new Set([...Object.keys(b), ...Object.keys(a)])];
  return keys
    .filter((key) => !SERVICE_KEYS.has(key) && !same(b[key], a[key]))
    .map((key) => ({ key, before: b[key], after: a[key] }));
}

export function formatValue(value: unknown): string {
  if (value === undefined || value === null) return '—';
  if (typeof value === 'boolean') return value ? 'да' : 'нет';
  if (Array.isArray(value)) {
    return value.map((item) => (isRecord(item) ? JSON.stringify(item) : String(item))).join(', ') || '—';
  }
  if (isRecord(value)) return JSON.stringify(value);
  return String(value);
}

/** Название действия; запись с кодом не из списка (старая или будущая) показывается кодом, а не пропадает. */
export const actionTitle = (action: string): string =>
  (AUDIT_ACTION_TITLES as Record<string, string>)[action] ?? action;

/** Дата из <input type="date"> — в местном времени, начало дня. */
export function dayStartIso(value: string): string | undefined {
  if (!value) return undefined;
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

/** «По» включает весь последний день: конец выбранной даты по местному времени. */
export function dayEndIso(value: string): string | undefined {
  if (!value) return undefined;
  const date = new Date(`${value}T23:59:59.999`);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}
