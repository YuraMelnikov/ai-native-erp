import type { GuardState } from '@erp/shared';
import type { Db } from '../db.js';
import { AppError } from '../errors.js';
import { Prisma } from '../generated/prisma/client.js';

const GUARD_TRANSACTION_ATTEMPTS = 3;

/**
 * Транзакция для проверки и записи guard'а последнего админа. Read Committed здесь недостаточно:
 * два конкурентных изменения читают одно и то же состояние до записи и оба проходят проверку.
 * Serializable обрывает одну из транзакций (P2034); повтор читает уже зафиксированное состояние,
 * и guard отклоняет изменение с 409.
 */
export async function guardTransaction<T>(
  db: Db,
  run: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await db.$transaction(run, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      if (!isTransactionConflict(error)) throw error;
      if (attempt >= GUARD_TRANSACTION_ATTEMPTS) {
        throw new AppError(
          409,
          'conflict',
          'Права администраторов изменились параллельно. Повторите запрос.',
        );
      }
      await new Promise((resolve) => setTimeout(resolve, 10 * attempt));
    }
  }
}

function isTransactionConflict(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') return true;
  // Драйвер может отдать конфликт (40001/40P01) сырым DriverAdapterError, не оборачивая в P2034.
  if (typeof error !== 'object' || error === null || !('cause' in error)) return false;
  const cause = (error as { cause?: { kind?: unknown } }).cause;
  return cause?.kind === 'TransactionWriteConflict';
}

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
