'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { flexRender } from '@tanstack/react-table';
import {
  getCoreRowModel,
  useLegacyTable,
  type LegacyColumnDef,
} from '@tanstack/react-table/legacy';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { TemporaryPasswordModal, UserActivityModal, UserSessionsModal } from '@/components/admin/user-dialogs';
import { UserFormModal } from '@/components/admin/user-form';
import { Badge, Button, EmptyState, Input, PageHeader, Select, Spinner } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import type { UserView } from '@/lib/types';
import { useMe } from '@/lib/use-me';

const PAGE_SIZE = 25;

interface Filters {
  search: string;
  isActive: 'all' | 'true' | 'false';
  roleId: string;
  departmentId: string;
  page: number;
}

const INITIAL_FILTERS: Filters = { search: '', isActive: 'all', roleId: '', departmentId: '', page: 1 };

export default function UsersPage() {
  const me = useMe();
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<Filters>(INITIAL_FILTERS);
  const [searchInput, setSearchInput] = useState('');
  const [formTarget, setFormTarget] = useState<UserView | 'new' | null>(null);
  const [temporaryPassword, setTemporaryPassword] = useState<string | null>(null);
  const [sessionsTarget, setSessionsTarget] = useState<UserView | null>(null);
  const [activityTarget, setActivityTarget] = useState<UserView | null>(null);

  const users = useQuery({
    queryKey: ['users', filters],
    queryFn: () =>
      api.users.list({
        ...(filters.search ? { search: filters.search } : {}),
        ...(filters.isActive === 'all' ? {} : { isActive: filters.isActive === 'true' }),
        ...(filters.roleId ? { roleId: filters.roleId } : {}),
        ...(filters.departmentId ? { departmentId: filters.departmentId } : {}),
        page: filters.page,
        pageSize: PAGE_SIZE,
      }),
  });
  const roles = useQuery({ queryKey: ['roles'], queryFn: api.roles.list });
  const departments = useQuery({ queryKey: ['departments'], queryFn: api.departments.list });

  const adminLevel = me.data?.modules.find((module) => module.key === 'admin')?.level ?? 'none';
  const canCreate = adminLevel === 'edit' || adminLevel === 'full';
  const departmentNames = useMemo(
    () => new Map((departments.data?.departments ?? []).map((department) => [department.id, department.name])),
    [departments.data],
  );

  const resetPassword = useMutation({
    mutationFn: (user: UserView) => api.users.resetPassword(user.id),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setTemporaryPassword(data.temporaryPassword);
    },
    onError: (error: unknown) => {
      toast.error(error instanceof ApiError ? error.message : 'Не удалось сбросить пароль');
    },
  });

  const columns = useMemo<LegacyColumnDef<UserView>[]>(
    () => [
      {
        accessorKey: 'login',
        header: 'Пользователь',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.fullName}</p>
            <p className="font-mono text-xs text-slate-500">{row.original.login}</p>
          </div>
        ),
      },
      {
        id: 'roles',
        header: 'Роли',
        cell: ({ row }) =>
          row.original.roles.length === 0 ? (
            <span className="text-xs text-slate-400">нет</span>
          ) : (
            <div className="flex flex-wrap gap-1">
              {row.original.roles.map((role) => (
                <Badge key={role.id} tone={role.isActive ? 'slate' : 'amber'}>
                  {role.name}
                </Badge>
              ))}
            </div>
          ),
      },
      {
        id: 'departments',
        header: 'Подразделения',
        cell: ({ row }) =>
          row.original.allDepartments ? (
            <Badge tone="green">все</Badge>
          ) : row.original.departmentIds.length === 0 ? (
            <span className="text-xs text-slate-400">нет</span>
          ) : (
            <div className="flex flex-wrap gap-1">
              {row.original.departmentIds.slice(0, 3).map((id) => (
                <Badge key={id}>{departmentNames.get(id) ?? '—'}</Badge>
              ))}
              {row.original.departmentIds.length > 3 ? (
                <span className="text-xs text-slate-500">+{row.original.departmentIds.length - 3}</span>
              ) : null}
            </div>
          ),
      },
      {
        id: 'status',
        header: 'Статус',
        cell: ({ row }) => (
          <div className="flex flex-col items-start gap-1">
            <Badge tone={row.original.isActive ? 'green' : 'slate'}>
              {row.original.isActive ? 'активен' : 'выключен'}
            </Badge>
            {row.original.mustChangePassword ? <Badge tone="amber">сменить пароль</Badge> : null}
          </div>
        ),
      },
      {
        id: 'lastLogin',
        header: 'Последний вход',
        cell: ({ row }) => (
          <span className="text-xs text-slate-500">
            {row.original.lastLoginAt ? formatDateTime(row.original.lastLoginAt) : 'ни разу'}
          </span>
        ),
      },
      {
        id: 'actions',
        header: () => <span className="block text-right">Действия</span>,
        cell: ({ row }) => {
          const user = row.original;
          const canOpenForm =
            user.actions.editProfile.allowed ||
            user.actions.editRoles.allowed ||
            user.actions.editDepartments.allowed ||
            user.actions.setAllDepartments.allowed;
          const activityPermit = user.isActive ? user.actions.deactivate : user.actions.activate;
          return (
            <div className="flex flex-wrap justify-end gap-1">
              <Button
                variant="secondary"
                className="px-2 py-1 text-xs"
                disabled={!canOpenForm}
                title={canOpenForm ? undefined : 'Недостаточно прав'}
                onClick={() => setFormTarget(user)}
              >
                Изменить
              </Button>
              <Button
                variant="ghost"
                className="px-2 py-1 text-xs"
                disabled={!user.actions.resetPassword.allowed || resetPassword.isPending}
                title={user.actions.resetPassword.reason ?? undefined}
                onClick={() => resetPassword.mutate(user)}
              >
                Пароль
              </Button>
              <Button
                variant="ghost"
                className="px-2 py-1 text-xs"
                onClick={() => setSessionsTarget(user)}
              >
                Сессии
              </Button>
              <Button
                variant="ghost"
                className="px-2 py-1 text-xs"
                disabled={!activityPermit.allowed}
                title={activityPermit.reason ?? undefined}
                onClick={() => setActivityTarget(user)}
              >
                {user.isActive ? 'Выключить' : 'Включить'}
              </Button>
            </div>
          );
        },
      },
    ],
    [departmentNames, resetPassword],
  );

  const table = useLegacyTable({
    data: users.data?.users ?? [],
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  const total = users.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div>
      <PageHeader
        title="Пользователи"
        description="Учётные записи, роли, подразделения и сессии."
        actions={
          <Button disabled={!canCreate} title={canCreate ? undefined : 'Недостаточно прав'} onClick={() => setFormTarget('new')}>
            Добавить пользователя
          </Button>
        }
      />

      <div className="mb-3 flex flex-wrap items-end gap-2 rounded-lg border border-slate-200 bg-white p-3">
        <form
          className="flex items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            setFilters((current) => ({ ...current, search: searchInput.trim(), page: 1 }));
          }}
        >
          <div>
            <label htmlFor="user-search" className="mb-1 block text-xs text-slate-500">
              Поиск
            </label>
            <Input
              id="user-search"
              placeholder="Логин или ФИО"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              className="w-56"
            />
          </div>
          <Button type="submit" variant="secondary" className="py-2">
            Найти
          </Button>
        </form>

        <div>
          <label htmlFor="filter-active" className="mb-1 block text-xs text-slate-500">
            Активность
          </label>
          <Select
            id="filter-active"
            value={filters.isActive}
            onChange={(event) =>
              setFilters((current) => ({ ...current, isActive: event.target.value as Filters['isActive'], page: 1 }))
            }
            className="w-36"
          >
            <option value="all">Все</option>
            <option value="true">Активные</option>
            <option value="false">Выключенные</option>
          </Select>
        </div>

        <div>
          <label htmlFor="filter-role" className="mb-1 block text-xs text-slate-500">
            Роль
          </label>
          <Select
            id="filter-role"
            value={filters.roleId}
            onChange={(event) => setFilters((current) => ({ ...current, roleId: event.target.value, page: 1 }))}
            className="w-48"
          >
            <option value="">Все роли</option>
            {(roles.data?.roles ?? []).map((role) => (
              <option key={role.id} value={role.id}>
                {role.name}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label htmlFor="filter-department" className="mb-1 block text-xs text-slate-500">
            Подразделение
          </label>
          <Select
            id="filter-department"
            value={filters.departmentId}
            onChange={(event) =>
              setFilters((current) => ({ ...current, departmentId: event.target.value, page: 1 }))
            }
            className="w-48"
          >
            <option value="">Все подразделения</option>
            {(departments.data?.departments ?? []).map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </Select>
        </div>

        <Button
          variant="ghost"
          onClick={() => {
            setFilters(INITIAL_FILTERS);
            setSearchInput('');
          }}
        >
          Сбросить
        </Button>
      </div>

      {users.isLoading ? <Spinner /> : null}
      {users.error ? (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">
          {users.error instanceof Error ? users.error.message : 'Не удалось загрузить пользователей'}
        </p>
      ) : null}

      {!users.isLoading && !users.error && (users.data?.users.length ?? 0) === 0 ? (
        <EmptyState title="Пользователей не найдено" description="Измените фильтры или создайте пользователя." />
      ) : null}

      {(users.data?.users.length ?? 0) > 0 ? (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full min-w-[960px] text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <th key={header.id} className="px-3 py-2 font-medium">
                      {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row) => (
                <tr key={row.id} className="border-t border-slate-100 align-top">
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-3 py-2">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <div className="mt-3 flex items-center justify-between text-sm text-slate-600">
        <span>
          Всего: {total} · страница {filters.page} из {pages}
        </span>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            disabled={filters.page <= 1}
            onClick={() => setFilters((current) => ({ ...current, page: current.page - 1 }))}
          >
            Назад
          </Button>
          <Button
            variant="secondary"
            disabled={filters.page >= pages}
            onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))}
          >
            Вперёд
          </Button>
        </div>
      </div>

      {formTarget ? (
        <UserFormModal
          {...(formTarget === 'new' ? {} : { user: formTarget })}
          roles={roles.data?.roles ?? []}
          departments={departments.data?.departments ?? []}
          onClose={() => setFormTarget(null)}
          onSaved={(password) => {
            setFormTarget(null);
            if (password) setTemporaryPassword(password);
          }}
        />
      ) : null}
      {temporaryPassword ? (
        <TemporaryPasswordModal password={temporaryPassword} onClose={() => setTemporaryPassword(null)} />
      ) : null}
      {sessionsTarget ? <UserSessionsModal user={sessionsTarget} onClose={() => setSessionsTarget(null)} /> : null}
      {activityTarget ? <UserActivityModal user={activityTarget} onClose={() => setActivityTarget(null)} /> : null}
    </div>
  );
}
