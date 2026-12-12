'use client';

import { ACCESS_LEVEL_TITLES, hasAccess, moduleTitle } from '@erp/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { RoleFormModal } from '@/components/admin/role-form';
import { Modal } from '@/components/modal';
import { Alert, Badge, Banner, Button, EmptyState, PageHeader, Spinner, Table, TableHead } from '@/components/ui';
import { levelsOf } from '@/lib/access';
import { api, ApiError } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import type { RolePermissionView, RoleView } from '@/lib/types';
import { useMe } from '@/lib/use-me';

function PermissionsSummary({ permissions }: { permissions: RolePermissionView[] }) {
  if (permissions.length === 0) return <span className="text-xs text-faint">Нет прав</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {permissions.map((permission) => (
        <span
          key={permission.moduleKey}
          className={
            permission.unknown
              ? 'rounded bg-warning-soft px-2 py-0.5 text-xs text-warning-text'
              : 'rounded bg-accent px-2 py-0.5 text-xs text-foreground-soft'
          }
          title={permission.unknown ? 'Ключ вне реестра модулей' : undefined}
        >
          {moduleTitle(permission.moduleKey)}: {ACCESS_LEVEL_TITLES[permission.level]}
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

  const levels = levelsOf(me.data?.modules ?? []);
  const canEdit = hasAccess(levels, 'admin', 'edit');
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
        <Banner tone="danger">
          {roles.error instanceof Error ? roles.error.message : 'Не удалось загрузить роли'}
        </Banner>
      ) : null}

      {!roles.isLoading && !roles.error && items.length === 0 ? (
        <EmptyState title="Ролей пока нет" description="Создайте роль и выдайте ей права по модулям." />
      ) : null}

      {items.length > 0 ? (
        <Table minWidth="min-w-[760px]">
          <TableHead>
            <tr>
              <th className="whitespace-nowrap px-4 py-2 font-medium">Роль</th>
              <th className="whitespace-nowrap px-4 py-2 font-medium">Права</th>
              <th className="whitespace-nowrap px-4 py-2 font-medium">Статус</th>
              <th className="whitespace-nowrap px-4 py-2 font-medium">Изменена</th>
              <th className="whitespace-nowrap px-4 py-2 text-right font-medium">Действия</th>
            </tr>
          </TableHead>
          <tbody>
            {items.map((role) => (
              <tr key={role.id} className="border-t border-accent align-top" data-testid={`role-${role.name}`}>
                <td className="px-4 py-2">
                  <p className="font-medium">{role.name}</p>
                  {role.description ? (
                    <p className="text-xs text-muted-foreground">{role.description}</p>
                  ) : null}
                </td>
                <td className="px-4 py-2">
                  <PermissionsSummary permissions={role.permissions} />
                </td>
                <td className="px-4 py-2">
                  <Badge tone={role.isActive ? 'green' : 'slate'}>
                    {role.isActive ? 'активна' : 'выключена'}
                  </Badge>
                </td>
                <td className="px-4 py-2 text-xs text-muted-foreground">{formatDateTime(role.updatedAt)}</td>
                <td className="px-4 py-2">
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
        </Table>
      ) : null}

      {formRole ? (
        <RoleFormModal
          {...(formRole === 'new' ? {} : { role: formRole })}
          modules={moduleList}
          levels={levels}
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
          <p className="text-sm text-foreground-soft">
            {statusTarget.isActive
              ? `Роль «${statusTarget.name}» перестанет давать права всем пользователям.`
              : `Роль «${statusTarget.name}» снова начнёт давать права.`}
          </p>
          {statusError ? <Alert messages={[statusError]} className="mt-2" /> : null}
        </Modal>
      ) : null}
    </div>
  );
}
