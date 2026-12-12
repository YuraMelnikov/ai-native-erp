import { MODULES } from '@erp/shared';
import type { ModuleAccess } from './types';

export interface NavItem {
  href: string;
  label: string;
}

/** Модули с уровнем none в меню не показываем (ТЗ §11). */
export function visibleModules(modules: readonly ModuleAccess[]): ModuleAccess[] {
  return modules.filter((module) => module.level !== 'none');
}

/** Первый пункт панели меню: главная с карточками модулей. */
export const HOME_ITEM: NavItem = { href: '/', label: 'Главная' };

/** Пункты меню модулей: видимый модуль → его первая страница из реестра `shared`. */
export function moduleNav(modules: readonly ModuleAccess[]): NavItem[] {
  return visibleModules(modules).flatMap((module) => {
    const definition = MODULES.find((item) => item.key === module.key);
    return definition ? [{ href: definition.href, label: module.title }] : [];
  });
}

/**
 * Подсвечен ли пункт на странице `pathname`. Пункт модуля ведёт на первую страницу раздела,
 * а гореть должен на любой его странице — сравниваем по первому сегменту. Для `/` так нельзя:
 * первый сегмент пустой, и «Главная» горела бы везде.
 */
export function isActivePath(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/';
  const section = href.split('/').slice(0, 2).join('/');
  return pathname === href || pathname.startsWith(`${section}/`);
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
