import { effectiveLevels, userActions, type AccessLevel, type AccessLevels, type UserActions } from '@erp/shared';
import type { SessionUser } from '../auth/sessions.js';
import { AppError } from '../errors.js';
import type { Prisma } from '../generated/prisma/client.js';
import { classifyUserUniqueConflict } from './unique-violation.js';

export const userInclude = {
  roles: { include: { role: { include: { permissions: true } } } },
  departments: { select: { departmentId: true } },
} satisfies Prisma.UserInclude;

export type UserWithAccess = Prisma.UserGetPayload<{ include: typeof userInclude }>;

export interface UserView {
  readonly id: string;
  readonly login: string;
  readonly fullName: string;
  readonly isActive: boolean;
  readonly mustChangePassword: boolean;
  readonly allDepartments: boolean;
  readonly externalId: string | null;
  readonly roleIds: string[];
  readonly roles: Array<{ id: string; name: string; isActive: boolean }>;
  readonly departmentIds: string[];
  readonly lastLoginAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly actions: UserActions;
}

export interface UserListResult {
  readonly users: UserView[];
  readonly total: number;
}

type RoleWithPermissions = {
  readonly isActive: boolean;
  readonly permissions: ReadonlyArray<{ readonly moduleKey: string; readonly level: AccessLevel }>;
};

export function levelsOfRoles(roles: readonly RoleWithPermissions[]): AccessLevels {
  return effectiveLevels(roles);
}

function levelsOfUser(user: UserWithAccess): AccessLevels {
  return levelsOfRoles(
    user.roles.map((userRole) => ({
      isActive: userRole.role.isActive,
      permissions: userRole.role.permissions.map((permission) => ({
        moduleKey: permission.moduleKey,
        level: permission.level,
      })),
    })),
  );
}

export function accessUser(user: UserWithAccess): { id: string; levels: AccessLevels } {
  return { id: user.id, levels: levelsOfUser(user) };
}

export function userView(user: UserWithAccess, actor: SessionUser): UserView {
  return {
    id: user.id,
    login: user.login,
    fullName: user.fullName,
    isActive: user.isActive,
    mustChangePassword: user.mustChangePassword,
    allDepartments: user.allDepartments,
    externalId: user.externalId,
    roleIds: user.roles.map((userRole) => userRole.roleId),
    roles: user.roles.map((userRole) => ({
      id: userRole.role.id,
      name: userRole.role.name,
      isActive: userRole.role.isActive,
    })),
    departmentIds: user.departments.map((department) => department.departmentId),
    lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
    actions: userActions(actor, accessUser(user)),
  };
}

export function auditView(user: UserWithAccess): Record<string, unknown> {
  return {
    id: user.id,
    login: user.login,
    fullName: user.fullName,
    isActive: user.isActive,
    mustChangePassword: user.mustChangePassword,
    allDepartments: user.allDepartments,
    externalId: user.externalId,
    roleIds: user.roles.map((userRole) => userRole.roleId),
    departmentIds: user.departments.map((department) => department.departmentId),
  };
}

export function mapUniqueViolation(error: unknown): never {
  const conflict = classifyUserUniqueConflict(error);
  if (conflict === 'login_taken') {
    throw new AppError(409, 'login_taken', 'Пользователь с таким логином уже существует');
  }
  if (conflict === 'external_id_taken') {
    throw new AppError(409, 'external_id_taken', 'Пользователь с таким внешним идентификатором уже существует');
  }
  if (conflict === 'conflict') throw new AppError(409, 'conflict', 'Запись с такими данными уже существует');
  throw error;
}
