import { describe, expect, it } from 'vitest';
import { levelsOf } from '../src/lib/access.js';

describe('levelsOf', () => {
  it('строит карту уровней из ответа /auth/me', () => {
    expect(levelsOf([{ key: 'admin', title: 'Администрирование', level: 'edit' }])).toEqual({
      admin: 'edit',
      technologist: 'none',
    });
  });

  it('отсутствующие модули считаются none', () => {
    expect(levelsOf([])).toEqual({ admin: 'none', technologist: 'none' });
  });
});
