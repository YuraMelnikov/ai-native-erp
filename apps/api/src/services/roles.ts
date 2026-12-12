import {
  MODULES,
  checkAdminGuard,
  checkRoleChange,
  isModuleKey,
  roleActions,
  type AccessLevel,
  type AccessLevels,
  type AdminGuardChange,
  type GuardState,
  type ModuleKey,
  type RoleActions,
} from '@erp/shared';
import type { roleCreateSchema, roleUpdateSchema } from '@erp/shared';
import type { z } from 'zod';
import { audit } from '../audit.js';
import type { Db } from '../db.js';
import { AppError } from '../errors.js';
import { Prisma, type Role, type RolePermission } from '../generated/prisma/client.js';

type CreateInput = z.infer<typeof roleCreateSchema>;
type UpdateInput = z.infer<typeof roleUpdateSchema>;
type RoleWithPermissions = Role & { permissions: RolePermission[] };

export interface RolePermissionView {
  readonly moduleKey: string;
  readonly level: AccessLevel;
  readonly unknown: boolean;
}

export interface RoleView {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly isActive: boolean;
  readonly permissions: RolePermissionView[];
  readonly actions: RoleActions;
  readonly createdAt: string;
  readonly updatedAt: string;
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

function roleNameConflict(error: unknown): never {
  if (isUniqueViolation(error)) throw new AppError(409, 'role_name_taken', 'Роль с таким названием уже существует');
  throw error;
}

function entriesOf(matrix: Partial<Record<ModuleKey, AccessLevel>>): Array<{ moduleKey: string; level: AccessLevel }> {
  return Object.entries(matrix).flatMap(([moduleKey, level]) => (level ? [{ moduleKey, level }] : []));
}

function permissionEntries(role: RoleWithPermissions): Array<{ moduleKey: string; level: AccessLevel }> {
  return role.permissions.map((permission) => ({ moduleKey: permission.moduleKey, level: permission.level }));
}

function sortedPermissions(role: RoleWithPermissions): RolePermissionView[] {
  const order = new Map<string, number>(MODULES.map((module, index) => [module.key, index]));
  return role.permissions
    .map((permission) => ({
      moduleKey: permission.moduleKey,
      level: permission.level,
      unknown: !isModuleKey(permission.moduleKey),
    }))
    .sort(
      (a, b) =>
        (order.get(a.moduleKey) ?? Number.MAX_SAFE_INTEGER) - (order.get(b.moduleKey) ?? Number.MAX_SAFE_INTEGER) ||
        a.moduleKey.localeCompare(b.moduleKey),
    );
}

function roleView(role: RoleWithPermissions, actorLevels: AccessLevels): RoleView {
  return {
    id: role.id,
    name: role.name,
    description: role.description,
    isActive: role.isActive,
    permissions: sortedPermissions(role),
    actions: roleActions(actorLevels, permissionEntries(role)),
    createdAt: role.createdAt.toISOString(),
    updatedAt: role.updatedAt.toISOString(),
  };
}

function auditView(role: RoleWithPermissions): Record<string, unknown> {
  return {
    id: role.id,
    name: role.name,
    description: role.description,
    isActive: role.isActive,
    permissions: sortedPermissions(role).map((permission) => ({
      moduleKey: permission.moduleKey,
      level: permission.level,
    })),
  };
}

export async function listRoles(db: Db, actorLevels: AccessLevels): Promise<RoleView[]> {
  const roles = await db.role.findMany({ orderBy: { name: 'asc' }, include: { permissions: true } });
  return roles.map((role) => roleView(role, actorLevels));
}

export async function createRole(
  db: Db,
  actorId: string,
  actorLevels: AccessLevels,
  input: CreateInput,
): Promise<RoleView> {
  const permissions = entriesOf(input.permissions);
  const escalation = checkRoleChange(actorLevels, [], { permissions });
  if (escalation.length > 0) {
    throw new AppError(
      403,
      'forbidden_role_change',
      escalation.map((issue) => issue.message).join(' '),
      escalation.map((issue) => ({ path: 'permissions', message: issue.message })),
    );
  }

  try {
    return await db.$transaction(async (tx) => {
      const role = await tx.role.create({
        data: {
          name: input.name,
          description: input.description ?? null,
          isActive: input.isActive,
          permissions: { create: permissions },
        },
        include: { permissions: true },
      });
      await audit(tx, {
        actorId,
        action: 'create',
        entity: 'role',
        entityId: role.id,
        after: auditView(role),
      });
      return roleView(role, actorLevels);
    });
  } catch (error) {
    return roleNameConflict(error);
  }
}

export async function updateRole(
  db: Db,
  actorId: string,
  actorLevels: AccessLevels,
  id: string,
  input: UpdateInput,
): Promise<RoleView> {
  try {
    return await db.$transaction(async (tx) => {
      const role = await tx.role.findUnique({ where: { id }, include: { permissions: true } });
      if (!role) throw new AppError(404, 'not_found', 'Роль не найдена');

      const current = permissionEntries(role);
      let next = current;
      if (input.permissions !== undefined) {
        next = entriesOf(input.permissions);
        const escalation = checkRoleChange(actorLevels, current, { permissions: next });
        if (escalation.length > 0) {
          throw new AppError(
            403,
            'forbidden_role_change',
            escalation.map((issue) => issue.message).join(' '),
            escalation.map((issue) => ({ path: 'permissions', message: issue.message })),
          );
        }
      }

      if (input.isActive !== undefined || input.permissions !== undefined) {
        const [roles, users] = await Promise.all([
          tx.role.findMany({
            select: { id: true, isActive: true, permissions: { select: { moduleKey: true, level: true } } },
          }),
          tx.user.findMany({ select: { id: true, isActive: true, roles: { select: { roleId: true } } } }),
        ]);
        const state: GuardState = {
          actorId,
          roles: roles.map((item) => ({
            id: item.id,
            isActive: item.isActive,
            permissions: item.permissions.map((permission) => ({
              moduleKey: permission.moduleKey,
              level: permission.level,
            })),
          })),
          users: users.map((user) => ({
            id: user.id,
            isActive: user.isActive,
            roleIds: user.roles.map((userRole) => userRole.roleId),
          })),
        };
        const change: AdminGuardChange = {
          kind: 'role',
          roleId: id,
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          ...(input.permissions !== undefined ? { permissions: next } : {}),
        };
        const violations = checkAdminGuard(state, change);
        if (violations.length > 0) {
          throw new AppError(
            409,
            'admin_guard',
            violations.map((issue) => issue.message).join(' '),
          );
        }
      }

      const data: Prisma.RoleUncheckedUpdateInput = {};
      if (input.name !== undefined) data.name = input.name;
      if (input.description !== undefined) data.description = input.description;
      if (input.isActive !== undefined) data.isActive = input.isActive;

      let updated: RoleWithPermissions = role;
      if (Object.keys(data).length > 0) {
        updated = await tx.role.update({ where: { id }, data, include: { permissions: true } });
      }
      if (input.permissions !== undefined) {
        await tx.rolePermission.deleteMany({ where: { roleId: id } });
        if (next.length > 0) {
          await tx.rolePermission.createMany({
            data: next.map((permission) => ({
              roleId: id,
              moduleKey: permission.moduleKey,
              level: permission.level,
            })),
          });
        }
        updated = await tx.role.findUniqueOrThrow({ where: { id }, include: { permissions: true } });
      }

      if (input.permissions !== undefined || Object.keys(data).length > 0) {
        await audit(tx, {
          actorId,
          action: 'update',
          entity: 'role',
          entityId: id,
          before: auditView(role),
          after: auditView(updated),
        });
      }

      return roleView(updated, actorLevels);
    });
  } catch (error) {
    return roleNameConflict(error);
  }
}
