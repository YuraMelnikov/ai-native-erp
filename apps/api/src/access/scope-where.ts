export interface ScopedUser {
  readonly allDepartments: boolean;
  /** Видимые подразделения с потомками; `null` — без ограничения. */
  readonly departmentScope: readonly string[] | null;
}

export interface ScopedDepartmentWhere {
  departmentId?: { in: string[] };
}

/**
 * Условие Prisma для данных, разрезанных по подразделениям (ТЗ §6).
 *
 * Контракт data-модуля (AGENTS.md §4.4): `scopeWhere(user)` добавляется в каждое чтение —
 * список, счётчик и карточку. Карточка ищется `findFirst` с этим условием и отдаёт 404;
 * `findUnique` по id в обход scope использовать нельзя. В тест модуля копируется шаблон
 * `apps/api/test/templates/department-scope.test.ts` — забытый фильтр делает тест красным.
 */
export function scopeWhere(user: ScopedUser): ScopedDepartmentWhere {
  if (user.allDepartments || user.departmentScope === null) return {};
  return { departmentId: { in: [...user.departmentScope] } };
}
