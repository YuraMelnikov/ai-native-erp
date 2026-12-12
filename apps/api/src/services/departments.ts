import { wouldCreateCycle } from '@erp/shared';
import type { departmentCreateSchema, departmentUpdateSchema } from '@erp/shared';
import type { z } from 'zod';
import { audit } from '../audit.js';
import type { Db } from '../db.js';
import { AppError } from '../errors.js';
import { Prisma, type Department } from '../generated/prisma/client.js';

type CreateInput = z.infer<typeof departmentCreateSchema>;
type UpdateInput = z.infer<typeof departmentUpdateSchema>;

export interface DepartmentView {
  readonly id: string;
  readonly name: string;
  readonly parentId: string | null;
  readonly externalId: string | null;
  readonly archivedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

function view(department: Department): DepartmentView {
  return {
    id: department.id,
    name: department.name,
    parentId: department.parentId,
    externalId: department.externalId,
    archivedAt: department.archivedAt?.toISOString() ?? null,
    createdAt: department.createdAt.toISOString(),
    updatedAt: department.updatedAt.toISOString(),
  };
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

function externalIdConflict(error: unknown): never {
  if (isUniqueViolation(error)) {
    throw new AppError(409, 'external_id_taken', 'Подразделение с таким внешним идентификатором уже существует');
  }
  throw error;
}

async function assertParent(tx: Prisma.TransactionClient, parentId: string): Promise<void> {
  const parent = await tx.department.findUnique({ where: { id: parentId }, select: { id: true } });
  if (!parent) throw new AppError(404, 'parent_not_found', 'Подразделение-родитель не найдено');
}

export async function listDepartments(db: Db): Promise<DepartmentView[]> {
  const departments = await db.department.findMany({ orderBy: [{ name: 'asc' }, { createdAt: 'asc' }] });
  return departments.map(view);
}

export async function createDepartment(db: Db, actorId: string, input: CreateInput): Promise<DepartmentView> {
  try {
    return await db.$transaction(async (tx) => {
      if (input.parentId) await assertParent(tx, input.parentId);

      const created = await tx.department.create({
        data: {
          name: input.name,
          parentId: input.parentId ?? null,
          externalId: input.externalId ?? null,
        },
      });
      await audit(tx, {
        actorId,
        action: 'create',
        entity: 'department',
        entityId: created.id,
        after: view(created),
      });
      return view(created);
    });
  } catch (error) {
    return externalIdConflict(error);
  }
}

export async function updateDepartment(
  db: Db,
  actorId: string,
  id: string,
  input: UpdateInput,
): Promise<DepartmentView> {
  try {
    return await db.$transaction(async (tx) => {
      const before = await tx.department.findUnique({ where: { id } });
      if (!before) throw new AppError(404, 'not_found', 'Подразделение не найдено');

      const data: Prisma.DepartmentUncheckedUpdateInput = {};
      if (input.name !== undefined) data.name = input.name;
      if (input.externalId !== undefined) data.externalId = input.externalId;

      if (input.parentId !== undefined && input.parentId !== before.parentId) {
        if (input.parentId !== null) {
          await assertParent(tx, input.parentId);
          const tree = await tx.department.findMany({ select: { id: true, parentId: true } });
          if (wouldCreateCycle(tree, id, input.parentId)) {
            throw new AppError(409, 'cycle', 'Нельзя перенести подразделение в себя или своего потомка');
          }
        }
        data.parentId = input.parentId;
      }

      if (input.archived !== undefined) {
        const archive = input.archived && before.archivedAt === null;
        const restore = !input.archived && before.archivedAt !== null;
        if (archive) {
          const [users, activeChildren] = await Promise.all([
            tx.userDepartment.count({ where: { departmentId: id } }),
            tx.department.count({ where: { parentId: id, archivedAt: null } }),
          ]);
          if (users > 0 || activeChildren > 0) {
            throw new AppError(
              409,
              'not_empty',
              'Нельзя архивировать подразделение с пользователями или активными дочерними подразделениями',
            );
          }
          data.archivedAt = new Date();
        } else if (restore) {
          data.archivedAt = null;
        }
      }

      if (Object.keys(data).length === 0) return view(before);

      const updated = await tx.department.update({ where: { id }, data });
      await audit(tx, {
        actorId,
        action: 'update',
        entity: 'department',
        entityId: id,
        before: view(before),
        after: view(updated),
      });
      return view(updated);
    });
  } catch (error) {
    return externalIdConflict(error);
  }
}
