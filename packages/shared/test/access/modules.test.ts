import { describe, expect, it } from 'vitest';
import { MODULES, MODULE_KEYS, isModuleKey, moduleKeySchema, moduleTitle } from '../../src/access/modules.js';

describe('реестр модулей', () => {
  it('содержит admin и не содержит дублей ключей', () => {
    const keys = MODULES.map((module) => module.key);
    expect(keys).toContain('admin');
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('MODULE_KEYS совпадает с ключами MODULES', () => {
    expect(MODULE_KEYS).toEqual(MODULES.map((module) => module.key));
  });

  it('moduleKeySchema принимает ключи реестра и отвергает чужие', () => {
    expect(moduleKeySchema.parse('admin')).toBe('admin');
    expect(moduleKeySchema.safeParse('warehouse').success).toBe(false);
    expect(isModuleKey('warehouse')).toBe(false);
    expect(isModuleKey('admin')).toBe(true);
  });

  it('moduleTitle возвращает название из реестра, иначе — сам ключ', () => {
    expect(moduleTitle('admin')).toBe('Администрирование');
    expect(moduleTitle('warehouse')).toBe('warehouse');
  });
});
