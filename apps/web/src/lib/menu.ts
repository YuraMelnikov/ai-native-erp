import type { ModuleAccess } from './types';

export interface NavItem {
  href: string;
  label: string;
}

/** Модули с уровнем none в меню не показываем (ТЗ §11). */
export function visibleModules(modules: readonly ModuleAccess[]): ModuleAccess[] {
  return modules.filter((module) => module.level !== 'none');
}

/** Есть ли у пользователя доступ к администрированию (модуль admin с уровнем не none). */
export function hasAdminAccess(modules: readonly ModuleAccess[]): boolean {
  return modules.some((module) => module.key === 'admin' && module.level !== 'none');
}

export function adminNav(modules: readonly ModuleAccess[]): NavItem[] {
  const admin = modules.find((module) => module.key === 'admin');
  if (!admin || admin.level === 'none') return [];

  const items: NavItem[] = [
    { href: '/admin/users', label: 'Пользователи' },
    { href: '/admin/roles', label: 'Роли' },
    { href: '/admin/departments', label: 'Подразделения' },
  ];
  if (admin.level === 'full') items.push({ href: '/admin/audit', label: 'Журнал' });
  return items;
}
