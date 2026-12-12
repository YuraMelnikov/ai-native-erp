import { MODULES, type AccessLevels } from '@erp/shared';

export interface UserViewInput {
  readonly id: string;
  readonly login: string;
  readonly fullName: string;
  readonly mustChangePassword: boolean;
  readonly allDepartments: boolean;
  readonly departmentIds: readonly string[];
}

export function userView(user: UserViewInput): UserViewInput & { departmentIds: string[] } {
  return {
    id: user.id,
    login: user.login,
    fullName: user.fullName,
    mustChangePassword: user.mustChangePassword,
    allDepartments: user.allDepartments,
    departmentIds: [...user.departmentIds],
  };
}

/** Меню строится из реестра; UI скрывает модули с уровнем `none`. */
export function modulesView(levels: AccessLevels): Array<{ key: string; title: string; level: string }> {
  return MODULES.map((module) => ({ key: module.key, title: module.title, level: levels[module.key] }));
}
