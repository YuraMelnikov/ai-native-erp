export interface ScopedUser {
  readonly allDepartments: boolean;
  /** Видимые подразделения с потомками; `null` — без ограничения. */
  readonly departmentScope: readonly string[] | null;
}

export interface ScopedDepartmentWhere {
  departmentId?: { in: string[] };
}

/**
 * Условие Prisma для данных, разрезанных по подразделениям. Каждый модуль обязан
 * добавлять его в каждый запрос списка и карточки по id (ТЗ §6).
 */
export function scopeWhere(user: ScopedUser): ScopedDepartmentWhere {
  if (user.allDepartments || user.departmentScope === null) return {};
  return { departmentId: { in: [...user.departmentScope] } };
}
