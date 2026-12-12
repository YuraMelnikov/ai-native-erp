import { Prisma } from '../generated/prisma/client.js';

interface P2002Meta {
  readonly target?: unknown;
  readonly driverAdapterError?: { readonly cause?: { readonly constraint?: { readonly index?: unknown } } };
}

/**
 * Точные идентификаторы нарушенного уникального ограничения: имя constraint и/или поля.
 * Prisma 7 с pg-адаптером кладёт имя в driverAdapterError; meta.target оставлен для других версий.
 * Возвращает null, если ошибка не P2002.
 */
export function uniqueConstraintIdentifiers(error: unknown): Set<string> | null {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') return null;

  const meta = error.meta as P2002Meta | undefined;
  const identifiers = new Set<string>();

  const index = meta?.driverAdapterError?.cause?.constraint?.index;
  if (typeof index === 'string' && index.length > 0) identifiers.add(index);

  if (Array.isArray(meta?.target)) {
    for (const field of meta.target) if (typeof field === 'string') identifiers.add(field);
  } else if (typeof meta?.target === 'string' && meta.target.length > 0) {
    identifiers.add(meta.target);
  }

  return identifiers;
}

export type UserUniqueConflict = 'login_taken' | 'external_id_taken' | 'conflict';

export function classifyUserUniqueConflict(error: unknown): UserUniqueConflict | null {
  const identifiers = uniqueConstraintIdentifiers(error);
  if (identifiers === null) return null;
  if (identifiers.has('users_login_key') || identifiers.has('login')) return 'login_taken';
  if (identifiers.has('users_externalId_key') || identifiers.has('externalId')) return 'external_id_taken';
  return 'conflict';
}

export type RoleUniqueConflict = 'role_name_taken' | 'conflict';

export function classifyRoleUniqueConflict(error: unknown): RoleUniqueConflict | null {
  const identifiers = uniqueConstraintIdentifiers(error);
  if (identifiers === null) return null;
  if (identifiers.has('roles_name_key') || identifiers.has('name')) return 'role_name_taken';
  return 'conflict';
}
