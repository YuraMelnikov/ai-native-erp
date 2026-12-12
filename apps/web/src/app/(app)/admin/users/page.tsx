'use client';

import { hasAccess } from '@erp/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { flexRender } from '@tanstack/react-table';
import { getCoreRowModel, useLegacyTable } from '@tanstack/react-table/legacy';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  TemporaryPasswordModal,
  UserActivityModal,
  UserSessionsModal,
} from '@/components/admin/user-dialogs';
import { UserFormModal } from '@/components/admin/user-form';
import { Modal } from '@/components/modal';
import {
  Banner,
  Button,
  EmptyState,
  Loading,
  PageHeader,
  Pagination,
  Table,
  TableHead,
} from '@/components/ui';
import { levelsOf } from '@/lib/access';
import { api, ApiError } from '@/lib/api';
import type { UserView } from '@/lib/types';
import { useMe } from '@/hooks/use-me';
import { INITIAL_FILTERS, UsersFilterBar, type Filters } from './user-filters';
import { userColumns } from './user-columns';

const PAGE_SIZE = 25;

export default function UsersPage() {
  const me = useMe();
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<Filters>(INITIAL_FILTERS);
  const [searchInput, setSearchInput] = useState('');
  const [formTarget, setFormTarget] = useState<UserView | 'new' | null>(null);
  const [temporaryPassword, setTemporaryPassword] = useState<string | null>(null);
  const [sessionsTarget, setSessionsTarget] = useState<UserView | null>(null);
  const [activityTarget, setActivityTarget] = useState<UserView | null>(null);
  const [resetTarget, setResetTarget] = useState<UserView | null>(null);

  // Поиск — с паузой, чтобы не дёргать сервер на каждую букву.
  useEffect(() => {
    const id = setTimeout(
      () =>
        setFilters((current) =>
          current.search === searchInput ? current : { ...current, search: searchInput, page: 1 },
        ),
      300,
    );
    return () => clearTimeout(id);
  }, [searchInput]);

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
    placeholderData: keepPreviousData,
  });
  const roles = useQuery({ queryKey: ['roles'], queryFn: api.roles.list });
  const departments = useQuery({ queryKey: ['departments'], queryFn: api.departments.list });

  const levels = levelsOf(me.data?.modules ?? []);
  const canCreate = hasAccess(levels, 'admin', 'edit');
  const departmentNames = useMemo(
    () =>
      new Map((departments.data?.departments ?? []).map((department) => [department.id, department.name])),
    [departments.data],
  );

  const resetPassword = useMutation({
    mutationFn: (user: UserView) => api.users.resetPassword(user.id),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setResetTarget(null);
      setTemporaryPassword(data.temporaryPassword);
    },
    onError: (error: unknown) => {
      toast.error(error instanceof ApiError ? error.message : 'Не удалось сбросить пароль');
    },
  });

  const columns = useMemo(
    () =>
      userColumns(departmentNames, {
        edit: setFormTarget,
        resetPassword: setResetTarget,
        sessions: setSessionsTarget,
        activity: setActivityTarget,
      }),
    [departmentNames],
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
          <Button
            disabled={!canCreate}
            title={canCreate ? undefined : 'Недостаточно прав'}
            onClick={() => setFormTarget('new')}
          >
            Добавить пользователя
          </Button>
        }
      />

      <UsersFilterBar
        filters={filters}
        searchInput={searchInput}
        roleOptions={roles.data?.roles ?? []}
        departmentOptions={departments.data?.departments ?? []}
        onSearchInput={setSearchInput}
        onFiltersChange={setFilters}
      />

      {users.isLoading ? <Loading /> : null}
      {users.error ? (
        <Banner tone="danger">
          {users.error instanceof Error ? users.error.message : 'Не удалось загрузить пользователей'}
        </Banner>
      ) : null}

      {!users.isLoading && !users.error && (users.data?.users.length ?? 0) === 0 ? (
        <EmptyState title="Пользователей не найдено" description="Измените фильтры или создайте пользователя." />
      ) : null}

      {(users.data?.users.length ?? 0) > 0 ? (
        <Table minWidth="min-w-[960px]">
          <TableHead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <th key={header.id} className="whitespace-nowrap px-4 py-2 font-medium">
                    {header.isPlaceholder
                      ? null
                      : flexRender(header.column.columnDef.header, header.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </TableHead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr
                key={row.id}
                className="border-t border-accent align-top"
                data-testid={`user-${row.original.login}`}
              >
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className="px-4 py-2">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </Table>
      ) : null}

      <Pagination
        total={total}
        page={filters.page}
        pages={pages}
        onPrev={() => setFilters((current) => ({ ...current, page: current.page - 1 }))}
        onNext={() => setFilters((current) => ({ ...current, page: current.page + 1 }))}
      />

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
      {sessionsTarget ? (
        <UserSessionsModal user={sessionsTarget} onClose={() => setSessionsTarget(null)} />
      ) : null}
      {activityTarget ? (
        <UserActivityModal user={activityTarget} onClose={() => setActivityTarget(null)} />
      ) : null}
      {resetTarget ? (
        <Modal
          open
          title="Сбросить пароль?"
          onClose={() => setResetTarget(null)}
          footer={
            <>
              <Button variant="secondary" onClick={() => setResetTarget(null)}>
                Отмена
              </Button>
              <Button
                variant="danger"
                loading={resetPassword.isPending}
                onClick={() => resetPassword.mutate(resetTarget)}
              >
                Сбросить
              </Button>
            </>
          }
        >
          <p className="text-sm text-foreground-soft">
            У пользователя <b>{resetTarget.login}</b> перестанет работать текущий пароль, все его сессии
            завершатся. Временный пароль покажется сразу после сброса.
          </p>
        </Modal>
      ) : null}
    </div>
  );
}
