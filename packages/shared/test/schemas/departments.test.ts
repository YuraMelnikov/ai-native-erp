import { describe, expect, it } from 'vitest';
import { departmentCreateSchema, departmentUpdateSchema } from '../../src/schemas/departments.js';

const DEPARTMENT_ID = '00000000-0000-4000-8000-000000000001';

describe('departmentCreateSchema', () => {
  it('нормализует имя и принимает родителя/внешний id', () => {
    const parsed = departmentCreateSchema.parse({
      name: '  Склад  ',
      parentId: DEPARTMENT_ID,
      externalId: ' 1C-001 ',
    });
    expect(parsed.name).toBe('Склад');
    expect(parsed.externalId).toBe('1C-001');
  });

  it('принимает корень и пустой внешний id', () => {
    expect(departmentCreateSchema.safeParse({ name: 'Склад', parentId: null }).success).toBe(true);
    expect(departmentCreateSchema.safeParse({ name: 'Склад', externalId: null }).success).toBe(true);
  });

  it('отвергает лишние поля и невалидный parentId', () => {
    expect(departmentCreateSchema.safeParse({ name: 'Склад', archived: true }).success).toBe(false);
    expect(departmentCreateSchema.safeParse({ name: 'Склад', parentId: 'not-uuid' }).success).toBe(false);
  });
});

describe('departmentUpdateSchema', () => {
  it('принимает перенос, переименование и архив', () => {
    expect(departmentUpdateSchema.safeParse({ parentId: null }).success).toBe(true);
    expect(departmentUpdateSchema.safeParse({ name: 'Цех' }).success).toBe(true);
    expect(departmentUpdateSchema.safeParse({ archived: true }).success).toBe(true);
  });

  it('отвергает пустой объект и лишние поля', () => {
    expect(departmentUpdateSchema.safeParse({}).success).toBe(false);
    expect(departmentUpdateSchema.safeParse({ isAdmin: true }).success).toBe(false);
  });

  it('не принимает пустой externalId', () => {
    expect(departmentUpdateSchema.safeParse({ externalId: '' }).success).toBe(false);
  });
});
