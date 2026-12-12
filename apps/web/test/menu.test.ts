import { describe, expect, it } from 'vitest';
import { adminNav, hasAdminAccess, visibleModules } from '../src/lib/menu.js';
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

  it('hasAdminAccess учитывает уровень admin', () => {
    expect(hasAdminAccess([admin('none')])).toBe(false);
    expect(hasAdminAccess([admin('view')])).toBe(true);
    expect(hasAdminAccess([admin('edit')])).toBe(true);
    expect(hasAdminAccess([admin('full')])).toBe(true);
    expect(hasAdminAccess([])).toBe(false);
  });
});
