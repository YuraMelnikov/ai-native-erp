import { describe, expect, it } from 'vitest';
import { buildTree, wouldCreateCycle, type DepartmentRecord } from '../../src/departments/tree.js';

const tree: DepartmentRecord[] = [
  { id: 'root', parentId: null },
  { id: 'a', parentId: 'root' },
  { id: 'a1', parentId: 'a' },
  { id: 'a2', parentId: 'a' },
  { id: 'a11', parentId: 'a1' },
  { id: 'b', parentId: 'root' },
  { id: 'b1', parentId: 'b' },
];

describe('buildTree', () => {
  it('строит дерево любой глубины с сохранением порядка', () => {
    const result = buildTree(tree);
    expect(result).toHaveLength(1);
    expect(result[0]?.id).toBe('root');
    expect(result[0]?.children.map((node) => node.id)).toEqual(['a', 'b']);
    const a1 = result[0]?.children[0]?.children[0];
    expect(a1?.id).toBe('a1');
    expect(a1?.children.map((node) => node.id)).toEqual(['a11']);
  });

  it('несколько корней и потерянные родители попадают в корень', () => {
    const result = buildTree([
      { id: 'x', parentId: null },
      { id: 'y', parentId: null },
      { id: 'orphan', parentId: 'missing' },
    ]);
    expect(result.map((node) => node.id)).toEqual(['x', 'y', 'orphan']);
  });

  it('не зацикливается на испорченных данных', () => {
    const result = buildTree([
      { id: 'a', parentId: 'b' },
      { id: 'b', parentId: 'a' },
    ]);
    expect(result.map((node) => node.id).sort()).toEqual(['a', 'b']);
  });
});

describe('wouldCreateCycle', () => {
  it('запрещает перенос в себя', () => {
    expect(wouldCreateCycle(tree, 'a', 'a')).toBe(true);
  });

  it('запрещает перенос в потомка любой глубины', () => {
    expect(wouldCreateCycle(tree, 'a', 'a1')).toBe(true);
    expect(wouldCreateCycle(tree, 'a', 'a11')).toBe(true);
    expect(wouldCreateCycle(tree, 'root', 'b1')).toBe(true);
  });

  it('разрешает перенос в другую ветку и в корень', () => {
    expect(wouldCreateCycle(tree, 'a', 'b')).toBe(false);
    expect(wouldCreateCycle(tree, 'a', null)).toBe(false);
  });

  it('не считает циклом отсутствующие узлы', () => {
    expect(wouldCreateCycle(tree, 'missing', 'a')).toBe(false);
    expect(wouldCreateCycle(tree, 'a', 'missing')).toBe(false);
  });
});
