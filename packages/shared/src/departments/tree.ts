export interface DepartmentRecord {
  readonly id: string;
  readonly parentId: string | null;
}

export type DepartmentTreeNode<T extends DepartmentRecord> = T & { children: DepartmentTreeNode<T>[] };

/**
 * Строит лес из плоского списка. Узлы с потерянным родителем и узлы, чья текущая
 * привязка образует цикл, становятся корнями — иначе они пропали бы из UI.
 */
export function buildTree<T extends DepartmentRecord>(flat: readonly T[]): DepartmentTreeNode<T>[] {
  const nodes = new Map<string, DepartmentTreeNode<T>>();
  for (const item of flat) {
    if (!nodes.has(item.id)) nodes.set(item.id, { ...item, children: [] });
  }

  const roots: DepartmentTreeNode<T>[] = [];
  for (const node of nodes.values()) {
    const parent = node.parentId === null ? undefined : nodes.get(node.parentId);
    if (parent === undefined || wouldCreateCycle(flat, node.id, node.parentId)) {
      roots.push(node);
    } else {
      parent.children.push(node);
    }
  }

  return roots;
}

/** Перенос `nodeId` под `newParentId` создаст цикл (в себя, в потомка или в уже испорченную ветку). */
export function wouldCreateCycle(
  tree: readonly DepartmentRecord[],
  nodeId: string,
  newParentId: string | null,
): boolean {
  if (newParentId === null) return false;

  const parentById = new Map(tree.map((node) => [node.id, node.parentId]));
  const visited = new Set<string>();
  let current: string | null = newParentId;

  while (current !== null) {
    if (current === nodeId) return true;
    if (visited.has(current)) return true;
    visited.add(current);
    current = parentById.get(current) ?? null;
  }

  return false;
}
