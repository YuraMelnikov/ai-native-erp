import type { DepartmentRecord } from './tree.js';

/**
 * Подразделения, данные которых видит пользователь: назначенные и все потомки
 * любой глубины. `null` — ограничения нет (`allDepartments`). Архивные не отбрасываем:
 * документы в них остаются видимыми.
 */
export function visibleDepartmentIds(
  tree: readonly DepartmentRecord[],
  assignedIds: readonly string[],
  allDepartments: boolean,
): Set<string> | null {
  if (allDepartments) return null;

  const childrenByParent = new Map<string, string[]>();
  for (const node of tree) {
    if (node.parentId === null) continue;
    const siblings = childrenByParent.get(node.parentId);
    if (siblings) siblings.push(node.id);
    else childrenByParent.set(node.parentId, [node.id]);
  }

  const visible = new Set<string>();
  const queue = [...assignedIds];
  while (queue.length > 0) {
    const id = queue.pop();
    if (id === undefined || visible.has(id)) continue;
    visible.add(id);
    for (const childId of childrenByParent.get(id) ?? []) queue.push(childId);
  }

  return visible;
}
