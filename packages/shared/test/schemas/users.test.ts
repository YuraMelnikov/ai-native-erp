import { describe, expect, it } from 'vitest';
import { userCreateSchema, userListQuerySchema, userUpdateSchema } from '../../src/schemas/users.js';

const ROLE_ID = '00000000-0000-4000-8000-000000000001';
const ROLE_ID_2 = '00000000-0000-4000-8000-000000000002';
const DEPARTMENT_ID = '00000000-0000-4000-8000-000000000003';

describe('userCreateSchema', () => {
  it('нормализует логин и имя', () => {
    const parsed = userCreateSchema.parse({ login: '  IVAN ', fullName: '  Иван  ' });
    expect(parsed.login).toBe('ivan');
    expect(parsed.fullName).toBe('Иван');
  });

  it('подставляет пустые списки и allDepartments', () => {
    const parsed = userCreateSchema.parse({ login: 'ivan', fullName: 'Иван' });
    expect(parsed.roleIds).toEqual([]);
    expect(parsed.departmentIds).toEqual([]);
    expect(parsed.allDepartments).toBe(false);
  });

  it('принимает роли и подразделения', () => {
    const parsed = userCreateSchema.parse({
      login: 'ivan',
      fullName: 'Иван',
      roleIds: [ROLE_ID],
      departmentIds: [DEPARTMENT_ID],
      allDepartments: true,
    });
    expect(parsed.roleIds).toEqual([ROLE_ID]);
    expect(parsed.allDepartments).toBe(true);
  });

  it('отвергает лишнее поле isAdmin', () => {
    expect(userCreateSchema.safeParse({ login: 'ivan', fullName: 'Иван', isAdmin: true }).success).toBe(false);
  });

  it('отвергает дубли и невалидные id', () => {
    expect(
      userCreateSchema.safeParse({ login: 'ivan', fullName: 'Иван', roleIds: [ROLE_ID, ROLE_ID] }).success,
    ).toBe(false);
    expect(
      userCreateSchema.safeParse({ login: 'ivan', fullName: 'Иван', departmentIds: ['not-uuid'] }).success,
    ).toBe(false);
  });
});

describe('userUpdateSchema', () => {
  it('принимает частичное изменение', () => {
    expect(userUpdateSchema.safeParse({ roleIds: [ROLE_ID, ROLE_ID_2] }).success).toBe(true);
    expect(userUpdateSchema.safeParse({ fullName: 'Пётр', isActive: false }).success).toBe(true);
    expect(userUpdateSchema.safeParse({ allDepartments: true }).success).toBe(true);
  });

  it('отвергает пустой объект и лишние поля', () => {
    expect(userUpdateSchema.safeParse({}).success).toBe(false);
    expect(userUpdateSchema.safeParse({ login: 'new-login' }).success).toBe(false);
    expect(userUpdateSchema.safeParse({ isAdmin: true }).success).toBe(false);
  });

  it('разрешает снять все роли и подразделения', () => {
    expect(userUpdateSchema.safeParse({ roleIds: [], departmentIds: [] }).success).toBe(true);
  });
});

describe('userListQuerySchema', () => {
  it('приводит query-строки и фильтры', () => {
    expect(userListQuerySchema.parse({ page: '2', pageSize: '50', isActive: 'false' })).toMatchObject({
      page: 2,
      pageSize: 50,
      isActive: false,
    });
    expect(userListQuerySchema.parse({})).toMatchObject({ page: 1, pageSize: 25 });
  });

  it('отвергает лишние параметры и неверные значения', () => {
    expect(userListQuerySchema.safeParse({ isAdmin: 'true' }).success).toBe(false);
    expect(userListQuerySchema.safeParse({ page: '0' }).success).toBe(false);
    expect(userListQuerySchema.safeParse({ isActive: 'yes' }).success).toBe(false);
  });
});
