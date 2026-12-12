'use client';

import { useQuery } from '@tanstack/react-query';
import { buildTree, hasAccess, type DepartmentTreeNode } from '@erp/shared';
import { useState } from 'react';
import { ArchiveDepartmentModal, MoveDepartmentModal } from '@/components/admin/department-actions';
import { CreateDepartmentModal, EditDepartmentModal } from '@/components/admin/department-forms';
import { Badge, Banner, Button, Card, EmptyState, PageHeader, Spinner } from '@/components/ui';
import { levelsOf } from '@/lib/access';
import { api } from '@/lib/api';
import type { DepartmentView } from '@/lib/types';
import { useMe } from '@/lib/use-me';

interface CreateTarget {
  parentId: string | null;
  parentName?: string;
}

interface ArchiveTarget {
  department: DepartmentView;
  archive: boolean;
}

function DepartmentNode({
  node,
  depth,
  canEdit,
  onCreate,
  onEdit,
  onMove,
  onArchive,
}: {
  node: DepartmentTreeNode<DepartmentView>;
  depth: number;
  canEdit: boolean;
  onCreate: (target: CreateTarget) => void;
  onEdit: (department: DepartmentView) => void;
  onMove: (department: DepartmentView) => void;
  onArchive: (target: ArchiveTarget) => void;
}) {
  return (
    <div>
      <div
        className="flex flex-wrap items-center gap-2 border-b border-accent px-3 py-2 hover:bg-muted"
        style={{ paddingLeft: `${12 + depth * 20}px` }}
        data-testid={`dept-${node.name}`}
      >
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{node.name}</span>
        {node.externalId ? <span className="text-xs text-faint">{node.externalId}</span> : null}
        {node.archivedAt ? <Badge tone="amber">Архив</Badge> : null}
        <div className="flex flex-wrap gap-1">
          <Button
            variant="ghost"
            className="px-2 py-1 text-xs"
            disabled={!canEdit}
            title={canEdit ? undefined : 'Недостаточно прав'}
            onClick={() => onCreate({ parentId: node.id, parentName: node.name })}
          >
            Добавить
          </Button>
          <Button
            variant="ghost"
            className="px-2 py-1 text-xs"
            disabled={!canEdit}
            title={canEdit ? undefined : 'Недостаточно прав'}
            onClick={() => onEdit(node)}
          >
            Изменить
          </Button>
          <Button
            variant="ghost"
            className="px-2 py-1 text-xs"
            disabled={!canEdit}
            title={canEdit ? undefined : 'Недостаточно прав'}
            onClick={() => onMove(node)}
          >
            Перенести
          </Button>
          <Button
            variant="ghost"
            className="px-2 py-1 text-xs"
            disabled={!canEdit}
            title={canEdit ? undefined : 'Недостаточно прав'}
            onClick={() => onArchive({ department: node, archive: !node.archivedAt })}
          >
            {node.archivedAt ? 'Вернуть' : 'В архив'}
          </Button>
        </div>
      </div>
      {node.children.map((child) => (
        <DepartmentNode
          key={child.id}
          node={child}
          depth={depth + 1}
          canEdit={canEdit}
          onCreate={onCreate}
          onEdit={onEdit}
          onMove={onMove}
          onArchive={onArchive}
        />
      ))}
    </div>
  );
}

export default function DepartmentsPage() {
  const me = useMe();
  const departments = useQuery({ queryKey: ['departments'], queryFn: api.departments.list });
  const [createTarget, setCreateTarget] = useState<CreateTarget | null>(null);
  const [editTarget, setEditTarget] = useState<DepartmentView | null>(null);
  const [moveTarget, setMoveTarget] = useState<DepartmentView | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<ArchiveTarget | null>(null);

  const levels = levelsOf(me.data?.modules ?? []);
  const canEdit = hasAccess(levels, 'admin', 'edit');
  const items = departments.data?.departments ?? [];
  const tree = buildTree(items);

  return (
    <div>
      <PageHeader
        title="Подразделения"
        description="Дерево подразделений ограничивает видимость данных в модулях."
        actions={
          <Button
            disabled={!canEdit}
            title={canEdit ? undefined : 'Недостаточно прав'}
            onClick={() => setCreateTarget({ parentId: null })}
          >
            Добавить корневое
          </Button>
        }
      />

      {departments.isLoading ? <Spinner /> : null}
      {departments.error ? (
        <Banner tone="danger">
          {departments.error instanceof Error
            ? departments.error.message
            : 'Не удалось загрузить подразделения'}
        </Banner>
      ) : null}

      {!departments.isLoading && !departments.error && items.length === 0 ? (
        <EmptyState
          title="Подразделений пока нет"
          description={
            canEdit ? 'Создайте первое подразделение или корневое дерево.' : 'Обратитесь к администратору.'
          }
        />
      ) : null}

      {tree.length > 0 ? (
        <Card className="overflow-x-auto">
          {tree.map((node) => (
            <DepartmentNode
              key={node.id}
              node={node}
              depth={0}
              canEdit={canEdit}
              onCreate={setCreateTarget}
              onEdit={setEditTarget}
              onMove={setMoveTarget}
              onArchive={setArchiveTarget}
            />
          ))}
        </Card>
      ) : null}

      {createTarget ? (
        <CreateDepartmentModal
          parentId={createTarget.parentId}
          {...(createTarget.parentName ? { parentName: createTarget.parentName } : {})}
          onClose={() => setCreateTarget(null)}
          onSaved={() => setCreateTarget(null)}
        />
      ) : null}
      {editTarget ? (
        <EditDepartmentModal
          department={editTarget}
          onClose={() => setEditTarget(null)}
          onSaved={() => setEditTarget(null)}
        />
      ) : null}
      {moveTarget ? (
        <MoveDepartmentModal
          department={moveTarget}
          departments={items}
          onClose={() => setMoveTarget(null)}
          onSaved={() => setMoveTarget(null)}
        />
      ) : null}
      {archiveTarget ? (
        <ArchiveDepartmentModal
          department={archiveTarget.department}
          archive={archiveTarget.archive}
          onClose={() => setArchiveTarget(null)}
          onSaved={() => setArchiveTarget(null)}
        />
      ) : null}
    </div>
  );
}
