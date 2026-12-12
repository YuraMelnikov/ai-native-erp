import type { Permit } from '@erp/shared';

/** Заблокировано ли поле формы и почему. Причина — текст, а не title: на планшетах подсказки не всплывают. */
export interface FieldState {
  disabled: boolean;
  hint: string | null;
}

const OPEN: FieldState = { disabled: false, hint: null };

export const permitState = (permit: Permit): FieldState =>
  permit.allowed ? OPEN : { disabled: true, hint: permit.reason };

/** Причины под блоком: без повторов, в порядке полей. */
export function blockHints(states: readonly FieldState[]): string[] {
  return [...new Set(states.flatMap((state) => (state.hint ? [state.hint] : [])))];
}

/**
 * id строки причины для aria-describedby: скринридер озвучивает причину блокировки вместе с полем.
 * Строки под блоком получают id `${prefix}-${индекс в blockHints}`.
 */
export function hintId(prefix: string, hints: readonly string[], state: FieldState): string | undefined {
  if (!state.hint) return undefined;
  const index = hints.indexOf(state.hint);
  return index < 0 ? undefined : `${prefix}-${index}`;
}
