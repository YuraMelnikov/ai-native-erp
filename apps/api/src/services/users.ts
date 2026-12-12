import {
  checkAdminGuard,
  checkUserChange,
  type AccessLevel,
  type AdminGuardChange,
} from '@erp/shared';
import type { userCreateSchema, userListQuerySchema, userUpdateSchema } from '@erp/shared';
import type { z } from 'zod';
import { generateTempPassword, hashPassword } from '../auth/password.js';
import type { SessionUser } from '../auth/sessions.js';
import { audit } from '../audit.js';
import type { Db } from '../db.js';
import { AppError } from '../errors.js';
import type { Prisma } from '../generated/prisma/client.js';
import { guardTransaction, loadGuardState } from './guard-state.js';
import { forbiddenChange } from './user-errors.js';
import {
  accessUser,
  auditView,
  levelsOfRoles,
  mapUniqueViolation,
  userInclude,
  userView,
  type UserListResult,
  type UserView,
} from './users-view.js';

export { levelsOfRoles } from './users-view.js';
export type { UserListResult, UserView } from './users-view.js';

type CreateInput = z.infer<typeof userCreateSchema>;
type UpdateInput = z.infer<typeof userUpdateSchema>;
type ListQuery = z.infer<typeof userListQuerySchema>;

async function loadRoles(
  tx: Prisma.TransactionClient,
  roleIds: readonly string[],
): Promise<Array<{ isActive: boolean; permissions: Array<{ moduleKey: string; level: AccessLevel }> }>> {
  if (roleIds.length === 0) return [];
  const roles = await tx.role.findMany({ where: { id: { in: [...roleIds] } }, include: { permissions: true } });
  if (roles.length !== roleIds.length) throw new AppError(400, 'invalid_reference', 'Некоторые роли не найдены');
  return roles.map((role) => ({
    isActive: role.isActive,
    permissions: role.permissions.map((permission) => ({
      moduleKey: permission.moduleKey,
      level: permission.level,
    })),
  }));
}

async function assertDepartments(tx: Prisma.TransactionClient, departmentIds: readonly string[]): Promise<void> {
  if (departmentIds.length === 0) return;
  const found = await tx.department.count({ where: { id: { in: [...departmentIds] } } });
  if (found !== departmentIds.length) {
    throw new AppError(400, 'invalid_reference', 'Некоторые подразделения не найдены');
  }
}

export async function listUsers(db: Db, actor: SessionUser, query: ListQuery): Promise<UserListResult> {
  const where: Prisma.UserWhereInput = {};
  if (query.search) {
    where.OR = [
      { login: { contains: query.search, mode: 'insensitive' } },
      { fullName: { contains: query.search, mode: 'insensitive' } },
    ];
  }
  if (query.isActive !== undefined) where.isActive = query.isActive;
  if (query.roleId) where.roles = { some: { roleId: query.roleId } };
  if (query.departmentId) where.departments = { some: { departmentId: query.departmentId } };

  const [users, total] = await Promise.all([
    db.user.findMany({
      where,
      include: userInclude,
      orderBy: { login: 'asc' },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    db.user.count({ where }),
  ]);

  return { users: users.map((user) => userView(user, actor)), total };
}

export async function createUser(
  db: Db,
  actor: SessionUser,
  input: CreateInput,
): Promise<{ user: UserView; temporaryPassword: string }> {
  const temporaryPassword = generateTempPassword();
  const passwordHash = await hashPassword(temporaryPassword);

  try {
    const created = await db.$transaction(async (tx) => {
      const roles = await loadRoles(tx, input.roleIds);
      await assertDepartments(tx, input.departmentIds);

      const target = { id: '', levels: levelsOfRoles(roles) };
      const violations = [
        ...checkUserChange(actor, target, 'roles'),
        ...checkUserChange(actor, target, 'departments'),
        ...checkUserChange(actor, target, 'allDepartments'),
      ];
      if (violations.length > 0) throw forbiddenChange(violations);

      const user = await tx.user.create({
        data: {
          login: input.login,
          fullName: input.fullName,
          passwordHash,
          mustChangePassword: true,
          allDepartments: input.allDepartments,
          externalId: input.externalId ?? null,
          roles: { create: input.roleIds.map((roleId) => ({ roleId })) },
          departments: { create: input.departmentIds.map((departmentId) => ({ departmentId })) },
        },
        include: userInclude,
      });
      await audit(tx, {
        actorId: actor.id,
        action: 'create',
        entity: 'user',
        entityId: user.id,
        after: auditView(user),
      });
      return user;
    });

    return { user: userView(created, actor), temporaryPassword };
  } catch (error) {
    return mapUniqueViolation(error);
  }
}

export async function updateUser(
  db: Db,
  actor: SessionUser,
  id: string,
  input: UpdateInput,
): Promise<UserView> {
  try {
    const updated = await guardTransaction(db, async (tx) => {
      const before = await tx.user.findUnique({ where: { id }, include: userInclude });
      if (!before) throw new AppError(404, 'not_found', 'Пользователь не найден');

      const roles =
        input.roleIds !== undefined
          ? await loadRoles(tx, input.roleIds)
          : before.roles.map((userRole) => ({
              isActive: userRole.role.isActive,
              permissions: userRole.role.permissions.map((permission) => ({
                moduleKey: permission.moduleKey,
                level: permission.level,
              })),
            }));
      if (input.departmentIds !== undefined) await assertDepartments(tx, input.departmentIds);

      if (input.isActive !== undefined || input.roleIds !== undefined) {
        const state = await loadGuardState(tx, actor.id);
        const change: AdminGuardChange = {
          kind: 'user',
          userId: id,
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          ...(input.roleIds !== undefined ? { roleIds: input.roleIds } : {}),
        };
        const violations = checkAdminGuard(state, change);
        if (violations.length > 0) {
          throw new AppError(409, 'admin_guard', violations.map((violation) => violation.message).join(' '));
        }
      }

      const target = { id, levels: levelsOfRoles(roles) };
      const violations = [
        ...(input.fullName !== undefined || input.externalId !== undefined
          ? checkUserChange(actor, target, 'profile')
          : []),
        ...(input.roleIds !== undefined ? checkUserChange(actor, target, 'roles') : []),
        ...(input.departmentIds !== undefined ? checkUserChange(actor, target, 'departments') : []),
        ...(input.allDepartments !== undefined ? checkUserChange(actor, target, 'allDepartments') : []),
        ...(input.isActive !== undefined
          ? checkUserChange(actor, target, input.isActive ? 'activate' : 'deactivate')
          : []),
      ];
      if (violations.length > 0) throw forbiddenChange(violations);

      const data: Prisma.UserUncheckedUpdateInput = {};
      if (input.fullName !== undefined) data.fullName = input.fullName;
      if (input.externalId !== undefined) data.externalId = input.externalId;
      if (input.allDepartments !== undefined) data.allDepartments = input.allDepartments;
      if (input.isActive !== undefined) data.isActive = input.isActive;
      if (Object.keys(data).length > 0) await tx.user.update({ where: { id }, data });

      if (input.roleIds !== undefined) {
        await tx.userRole.deleteMany({ where: { userId: id } });
        if (input.roleIds.length > 0) {
          await tx.userRole.createMany({ data: input.roleIds.map((roleId) => ({ userId: id, roleId })) });
        }
      }
      if (input.departmentIds !== undefined) {
        await tx.userDepartment.deleteMany({ where: { userId: id } });
        if (input.departmentIds.length > 0) {
          await tx.userDepartment.createMany({
            data: input.departmentIds.map((departmentId) => ({ userId: id, departmentId })),
          });
        }
      }

      if (input.isActive === false) await tx.session.deleteMany({ where: { userId: id } });

      const after = await tx.user.findUniqueOrThrow({ where: { id }, include: userInclude });
      await audit(tx, {
        actorId: actor.id,
        action: 'update',
        entity: 'user',
        entityId: id,
        before: auditView(before),
        after: auditView(after),
      });
      return after;
    });

    return userView(updated, actor);
  } catch (error) {
    return mapUniqueViolation(error);
  }
}

export async function resetUserPassword(
  db: Db,
  actor: SessionUser,
  id: string,
): Promise<{ temporaryPassword: string }> {
  const target = await db.user.findUnique({ where: { id }, include: userInclude });
  if (!target) throw new AppError(404, 'not_found', 'Пользователь не найден');

  const violations = checkUserChange(actor, accessUser(target), 'resetPassword');
  if (violations.length > 0) throw forbiddenChange(violations);

  const temporaryPassword = generateTempPassword();
  const passwordHash = await hashPassword(temporaryPassword);
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id }, data: { passwordHash, mustChangePassword: true } });
    await tx.session.deleteMany({ where: { userId: id } });
    await audit(tx, {
      actorId: actor.id,
      action: 'reset_password',
      entity: 'user',
      entityId: id,
      after: { mustChangePassword: true },
    });
  });

  return { temporaryPassword };
}
