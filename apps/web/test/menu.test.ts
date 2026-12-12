import { describe, expect, it } from 'vitest';
import { adminNav, isActivePath, moduleNav, visibleModules } from '../src/lib/menu.js';
import type { ModuleAccess } from '../src/lib/types.js';

const admin = (level: ModuleAccess['level']): ModuleAccess => ({
  key: 'admin',
  title: 'Администрирование',
  level,
});

describe('меню по правам', () => {
  it('скрывает модули с уровнем none', () => {
    expect(visibleModules([admin('none')])).toEqual([]);
    expect(visibleModules([admin('view')])).toHaveLength(1);
  });

  it('moduleNav ведёт на первую страницу модуля из реестра shared', () => {
    expect(moduleNav([admin('none')])).toEqual([]);
    expect(moduleNav([admin('view')])).toEqual([
      { href: '/admin/users', label: 'Администрирование' },
    ]);
  });

  it('isActivePath: модуль горит на любой своей странице, «Главная» — только на /', () => {
    expect(isActivePath('/admin/users', '/admin/users')).toBe(true);
    expect(isActivePath('/admin/roles', '/admin/users')).toBe(true);
    expect(isActivePath('/', '/admin/users')).toBe(false);
    expect(isActivePath('/', '/')).toBe(true);
    expect(isActivePath('/admin/users', '/')).toBe(false);
  });

  it('журнал доступен только admin: full', () => {
    expect(adminNav([admin('none')])).toEqual([]);
    expect(adminNav([admin('view')]).map((item) => item.href)).toEqual([
      '/admin/users',
      '/admin/roles',
      '/admin/departments',
    ]);
    expect(adminNav([admin('edit')])).toHaveLength(3);
    expect(adminNav([admin('full')]).map((item) => item.href)).toContain('/admin/audit');
  });
});
