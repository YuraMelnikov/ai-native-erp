import { describe, expect, it } from 'vitest';
import { blockHints, hintId, permitState } from '../src/lib/field-access.js';

const open = { allowed: true, reason: null } as const;
const denied = { allowed: false, reason: 'Нет прав' } as const;

describe('permitState', () => {
  it('переводит Permit в состояние поля', () => {
    expect(permitState(open)).toEqual({ disabled: false, hint: null });
    expect(permitState(denied)).toEqual({ disabled: true, hint: 'Нет прав' });
  });
});

describe('blockHints', () => {
  it('убирает повторы, сохраняя порядок', () => {
    expect(
      blockHints([permitState(denied), permitState(denied), permitState({ allowed: false, reason: 'Другое' })]),
    ).toEqual(['Нет прав', 'Другое']);
  });
});

describe('hintId', () => {
  it('даёт id строке с причиной и пусто для открытого поля', () => {
    const hints = ['Нет прав'];
    expect(hintId('p', hints, permitState(denied))).toBe('p-0');
    expect(hintId('p', hints, permitState(open))).toBeUndefined();
  });
});
