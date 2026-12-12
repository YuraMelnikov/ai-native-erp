import { describe, expect, it } from 'vitest';
import {
  ACCESS_LEVELS,
  ACCESS_LEVEL_TITLES,
  accessLevelSchema,
  compareLevels,
  maxLevel,
  type AccessLevel,
} from '../../src/access/levels.js';

describe('уровни доступа', () => {
  it('идут от none к full', () => {
    expect(ACCESS_LEVELS).toEqual(['none', 'view', 'edit', 'full']);
  });

  it('accessLevelSchema отвергает неизвестный уровень', () => {
    expect(accessLevelSchema.safeParse('write').success).toBe(false);
    expect(accessLevelSchema.parse('full')).toBe('full');
  });

  it('compareLevels упорядочивает уровни', () => {
    expect(compareLevels('none', 'view')).toBeLessThan(0);
    expect(compareLevels('edit', 'view')).toBeGreaterThan(0);
    expect(compareLevels('full', 'full')).toBe(0);
  });

  it('maxLevel возвращает старший уровень', () => {
    expect(maxLevel('none', 'view')).toBe('view');
    expect(maxLevel('edit', 'view')).toBe('edit');
    expect(maxLevel('full', 'full')).toBe('full');
  });

  it('все уровни сравнимы друг с другом', () => {
    for (const a of ACCESS_LEVELS) {
      for (const b of ACCESS_LEVELS) {
        const expected = ACCESS_LEVELS.indexOf(a) - ACCESS_LEVELS.indexOf(b);
        expect(Math.sign(compareLevels(a as AccessLevel, b as AccessLevel))).toBe(Math.sign(expected));
      }
    }
  });

  it('у каждого уровня есть подпись', () => {
    for (const level of ACCESS_LEVELS) expect(ACCESS_LEVEL_TITLES[level]).toBeTruthy();
  });
});
