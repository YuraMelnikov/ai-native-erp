import { describe, expect, it } from 'vitest';
import { scopeWhere } from '../../src/access/scope-where.js';

describe('scopeWhere', () => {
  it('allDepartments снимает ограничение', () => {
    expect(scopeWhere({ allDepartments: true, departmentScope: ['a'] })).toEqual({});
    expect(scopeWhere({ allDepartments: true, departmentScope: null })).toEqual({});
  });

  it('departmentScope = null тоже снимает ограничение', () => {
    expect(scopeWhere({ allDepartments: false, departmentScope: null })).toEqual({});
  });

  it('ограничивает видимыми подразделениями', () => {
    expect(scopeWhere({ allDepartments: false, departmentScope: ['a', 'b'] })).toEqual({
      departmentId: { in: ['a', 'b'] },
    });
  });

  it('пустой scope не открывает всё', () => {
    expect(scopeWhere({ allDepartments: false, departmentScope: [] })).toEqual({ departmentId: { in: [] } });
  });
});
