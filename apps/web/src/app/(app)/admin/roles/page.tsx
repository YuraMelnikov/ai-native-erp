'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { RoleFormModal } from '@/components/admin/role-form';
import { Modal } from '@/components/modal';
import { Badge, Button, EmptyState, PageHeader, Spinner } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import type { RolePermissionView, RoleView } from '@/lib/types';
import { useMe } from '@/lib/use-me';

const LEVEL_LABELS: Record<string, string> = {
  none: 'нет',
  view: 'просмотр',
  edit: 'изменение',
  full: 'полный',
};

function PermissionsSummary({ permissions }: { permissions: RolePermissionView[] }) {
  if (permissions.length === 0) return <span className="text-xs text-slate-400">Нет прав</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {permissions.map((permission) => (
        <span
          key={permission.moduleKey}
          className={
            permission.unknown
              ? 'rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-800'
              : 'rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-700'
          }
          title={permission.unknown ? 'Ключ вне реестра модулей' : undefined}
        >
          {permission.moduleKey}: {LEVEL_LABELS[permission.level] ?? permission.level}
          {permission.unknown ? ' ⚠' : ''}
        </span>
      ))}
    </div>
  );
}

export default function RolesPage() {
  const me = useMe();
  const queryClient = useQueryClient();
  const roles = useQuery({ queryKey: ['roles'], queryFn: api.roles.list });
  const modules = useQuery({ queryKey: ['modules'], queryFn: api.modules.list });
  const [formRole, setFormRole] = useState<RoleView | 'new' | null>(null);
  const [statusTarget, setStatusTarget] = useState<RoleView | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const actorLevel = me.data?.modules.find((module) => module.key === 'admin')?.level ?? 'none';
  const canEdit = actorLevel === 'edit' || actorLevel === 'full';
  const moduleList = useMemo(() => modules.data?.modules ?? [], [modules.data]);
  const items = roles.data?.roles ?? [];

  const status = useMutation({
    mutationFn: (target: RoleView) => api.roles.update(target.id, { isActive: !target.isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] });
      toast.success(statusTarget?.isActive ? 'Роль деактивирована' : 'Роль активирована');
      setStatusTarget(null);
      setStatusError(null);
    },
    onError: (error: unknown) => {
      setStatusError(error instanceof ApiError ? error.message : 'Не удалось изменить статус роли');
    },
  });

  return (
    <div>
      <PageHeader
        title="Роли и права"
        description="Права выдаются по модулям; у пользователя действует максимум по его активным ролям."
        actions={
          <Button
            disabled={!canEdit || moduleList.length === 0}
            title={canEdit ? undefined : 'Недостаточно прав'}
            onClick={() => setFormRole('new')}
          >
            Добавить роль
          </Button>
        }
      />

      {roles.isLoading ? <Spinner /> : null}
      {roles.error ? (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">
          {roles.error instanceof Error ? roles.error.message : 'Не удалось загрузить роли'}
        </p>
      ) : null}

      {!roles.isLoading && !roles.error && items.length === 0 ? (
        <EmptyState title="Ролей пока нет" description="Создайте роль и выдайте ей права по модулям." />
      ) : null}

      {items.length > 0 ? (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2 font-medium">Роль</th>
                <th className="px-3 py-2 font-medium">Права</th>
                <th className="px-3 py-2 font-medium">Статус</th>
                <th className="px-3 py-2 font-medium">Изменена</th>
                <th className="px-3 py-2 text-right font-medium">Действия</th>
              </tr>
            </thead>
            <tbody>
              {items.map((role) => (
                <tr key={role.id} className="border-t border-slate-100 align-top">
                  <td className="px-3 py-2">
                    <p className="font-medium">{role.name}</p>
                    {role.description ? <p className="text-xs text-slate-500">{role.description}</p> : null}
                  </td>
                  <td className="px-3 py-2">
                    <PermissionsSummary permissions={role.permissions} />
                  </td>
                  <td className="px-3 py-2">
                    <Badge tone={role.isActive ? 'green' : 'slate'}>{role.isActive ? 'активна' : 'выключена'}</Badge>
                  </td>
                  <td className="px-3 py-2 text-xs text-slate-500">{formatDateTime(role.updatedAt)}</td>
                  <td className="px-3 py-2">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="secondary"
                        className="px-2 py-1 text-xs"
                        disabled={!role.actions.edit.allowed}
                        title={role.actions.edit.reason ?? undefined}
                        onClick={() => setFormRole(role)}
                      >
                        Изменить
                      </Button>
                      <Button
                        variant={role.isActive ? 'ghost' : 'secondary'}
                        className="px-2 py-1 text-xs"
                        disabled={!role.actions.deactivate.allowed}
                        title={role.actions.deactivate.reason ?? undefined}
                        onClick={() => {
                          setStatusError(null);
                          setStatusTarget(role);
                        }}
                      >
                        {role.isActive ? 'Деактивировать' : 'Активировать'}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {formRole ? (
        <RoleFormModal
          {...(formRole === 'new' ? {} : { role: formRole })}
          modules={moduleList}
          actorLevel={actorLevel}
          onClose={() => setFormRole(null)}
          onSaved={() => setFormRole(null)}
        />
      ) : null}

      {statusTarget ? (
        <Modal
          open
          title={statusTarget.isActive ? 'Деактивировать роль?' : 'Активировать роль?'}
          onClose={() => setStatusTarget(null)}
          footer={
            <>
              <Button variant="secondary" onClick={() => setStatusTarget(null)}>
                Отмена
              </Button>
              <Button
                variant={statusTarget.isActive ? 'danger' : 'primary'}
                loading={status.isPending}
                onClick={() => status.mutate(statusTarget)}
              >
                {statusTarget.isActive ? 'Деактивировать' : 'Активировать'}
              </Button>
            </>
          }
        >
          <p className="text-sm text-slate-700">
            {statusTarget.isActive
              ? `Роль «${statusTarget.name}» перестанет давать права всем пользователям.`
              : `Роль «${statusTarget.name}» снова начнёт давать права.`}
          </p>
          {statusError ? <p className="mt-2 text-sm text-red-600">{statusError}</p> : null}
        </Modal>
      ) : null}
    </div>
  );
}
