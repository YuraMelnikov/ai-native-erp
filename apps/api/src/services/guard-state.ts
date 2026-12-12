import type { GuardState } from '@erp/shared';
import type { Prisma } from '../generated/prisma/client.js';

/** Состояние для checkAdminGuard: роли с правами и пользователи с ролями. */
export async function loadGuardState(tx: Prisma.TransactionClient, actorId: string): Promise<GuardState> {
  const [roles, users] = await Promise.all([
    tx.role.findMany({
      select: { id: true, isActive: true, permissions: { select: { moduleKey: true, level: true } } },
    }),
    tx.user.findMany({ select: { id: true, isActive: true, roles: { select: { roleId: true } } } }),
  ]);

  return {
    actorId,
    roles: roles.map((role) => ({
      id: role.id,
      isActive: role.isActive,
      permissions: role.permissions.map((permission) => ({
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
}
