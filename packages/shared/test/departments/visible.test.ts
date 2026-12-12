import { describe, expect, it } from 'vitest';
import { visibleDepartmentIds } from '../../src/departments/visible.js';
import type { DepartmentRecord } from '../../src/departments/tree.js';

interface Department extends DepartmentRecord {
  archivedAt: Date | null;
}

const tree: Department[] = [
  { id: 'root', parentId: null, archivedAt: null },
  { id: 'a', parentId: 'root', archivedAt: null },
  { id: 'a1', parentId: 'a', archivedAt: null },
  { id: 'a11', parentId: 'a1', archivedAt: null },
  { id: 'b', parentId: 'root', archivedAt: null },
  { id: 'b1', parentId: 'b', archivedAt: null },
  { id: 'archived', parentId: 'root', archivedAt: new Date('2026-01-01') },
  { id: 'archived-child', parentId: 'archived', archivedAt: new Date('2026-01-02') },
];

describe('visibleDepartmentIds', () => {
  it('добавляет потомков любой глубины', () => {
    const visible = visibleDepartmentIds(tree, ['a'], false);
    expect(visible).toEqual(new Set(['a', 'a1', 'a11']));
  });

  it('объединяет несколько назначенных веток', () => {
    const visible = visibleDepartmentIds(tree, ['a1', 'b'], false);
    expect(visible).toEqual(new Set(['a1', 'a11', 'b', 'b1']));
  });

  it('учитывает архивные подразделения', () => {
    const visible = visibleDepartmentIds(tree, ['archived'], false);
    expect(visible).toEqual(new Set(['archived', 'archived-child']));
  });

  it('без назначений возвращает пустое множество', () => {
    expect(visibleDepartmentIds(tree, [], false)).toEqual(new Set());
  });

  it('allDepartments снимает ограничение', () => {
    expect(visibleDepartmentIds(tree, ['a'], true)).toBeNull();
  });

  it('не зацикливается на испорченных данных', () => {
    const broken: DepartmentRecord[] = [
      { id: 'x', parentId: 'y' },
      { id: 'y', parentId: 'x' },
    ];
    const visible = visibleDepartmentIds(broken, ['x'], false);
    expect(visible).toEqual(new Set(['x', 'y']));
  });
});
