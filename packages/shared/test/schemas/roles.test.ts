import { describe, expect, it } from 'vitest';
import { roleCreateSchema, roleUpdateSchema } from '../../src/schemas/roles.js';

describe('roleCreateSchema', () => {
  it('принимает частичную матрицу прав', () => {
    const parsed = roleCreateSchema.parse({ name: '  Кладовщик ', permissions: { admin: 'view' } });
    expect(parsed.name).toBe('Кладовщик');
    expect(parsed.permissions).toEqual({ admin: 'view' });
  });

  it('подставляет пустую матрицу и активность', () => {
    const parsed = roleCreateSchema.parse({ name: 'Кладовщик' });
    expect(parsed.permissions).toEqual({});
    expect(parsed.isActive).toBe(true);
  });

  it('отвергает невалидный уровень и чужой модуль', () => {
    expect(roleCreateSchema.safeParse({ name: 'Роль', permissions: { admin: 'write' } }).success).toBe(false);
    expect(roleCreateSchema.safeParse({ name: 'Роль', permissions: { warehouse: 'view' } }).success).toBe(false);
  });

  it('отвергает лишние поля', () => {
    expect(roleCreateSchema.safeParse({ name: 'Роль', isAdmin: true }).success).toBe(false);
  });
});

describe('roleUpdateSchema', () => {
  it('принимает частичное изменение', () => {
    expect(roleUpdateSchema.safeParse({ permissions: { admin: 'full' } }).success).toBe(true);
    expect(roleUpdateSchema.safeParse({ isActive: false }).success).toBe(true);
  });

  it('отвергает пустой объект и лишние поля', () => {
    expect(roleUpdateSchema.safeParse({}).success).toBe(false);
    expect(roleUpdateSchema.safeParse({ permissions: { admin: 'write' } }).success).toBe(false);
    expect(roleUpdateSchema.safeParse({ isAdmin: true }).success).toBe(false);
  });
});
