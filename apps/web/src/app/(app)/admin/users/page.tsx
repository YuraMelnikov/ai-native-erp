'use client';

import { hasAccess } from '@erp/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { flexRender } from '@tanstack/react-table';
import { getCoreRowModel, useLegacyTable, type LegacyColumnDef } from '@tanstack/react-table/legacy';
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
  Badge,
  Banner,
  Button,
  EmptyState,
  FilterBar,
  FilterField,
  Input,
  PageHeader,
  Pagination,
  Select,
  Spinner,
  Table,
  TableHead,
} from '@/components/ui';
import { levelsOf } from '@/lib/access';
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

  const columns = useMemo<LegacyColumnDef<UserView>[]>(
    () => [
      {
        accessorKey: 'login',
        header: 'Пользователь',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.fullName}</p>
            <p className="font-mono text-xs text-muted-foreground">{row.original.login}</p>
          </div>
        ),
      },
      {
        id: 'roles',
        header: 'Роли',
        cell: ({ row }) =>
          row.original.roles.length === 0 ? (
            <span className="text-xs text-faint">нет</span>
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
            <span className="text-xs text-faint">нет</span>
          ) : (
            <div className="flex flex-wrap gap-1">
              {row.original.departmentIds.slice(0, 3).map((id) => (
                <Badge key={id}>{departmentNames.get(id) ?? '—'}</Badge>
              ))}
              {row.original.departmentIds.length > 3 ? (
                <span className="text-xs text-muted-foreground">
                  +{row.original.departmentIds.length - 3}
                </span>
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
          <span className="text-xs text-muted-foreground">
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
                disabled={!user.actions.resetPassword.allowed}
                title={user.actions.resetPassword.reason ?? undefined}
                onClick={() => setResetTarget(user)}
              >
                Пароль
              </Button>
              <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => setSessionsTarget(user)}>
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

      <FilterBar>
        <FilterField label="Поиск" htmlFor="user-search">
          <Input
            id="user-search"
            placeholder="Логин или ФИО"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            className="w-56"
          />
        </FilterField>

        <FilterField label="Активность" htmlFor="filter-active">
          <Select
            id="filter-active"
            value={filters.isActive}
            onChange={(event) =>
              setFilters((current) => ({
                ...current,
                isActive: event.target.value as Filters['isActive'],
                page: 1,
              }))
            }
            className="w-36"
          >
            <option value="all">Все</option>
            <option value="true">Активные</option>
            <option value="false">Выключенные</option>
          </Select>
        </FilterField>

        <FilterField label="Роль" htmlFor="filter-role">
          <Select
            id="filter-role"
            value={filters.roleId}
            onChange={(event) =>
              setFilters((current) => ({ ...current, roleId: event.target.value, page: 1 }))
            }
            className="w-48"
          >
            <option value="">Все роли</option>
            {(roles.data?.roles ?? []).map((role) => (
              <option key={role.id} value={role.id}>
                {role.name}
              </option>
            ))}
          </Select>
        </FilterField>

        <FilterField label="Подразделение" htmlFor="filter-department">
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
        </FilterField>

        <Button
          variant="ghost"
          onClick={() => {
            setFilters(INITIAL_FILTERS);
            setSearchInput('');
          }}
        >
          Сбросить
        </Button>
      </FilterBar>

      {users.isLoading ? <Spinner /> : null}
      {users.error ? (
        <Banner tone="danger">
          {users.error instanceof Error ? users.error.message : 'Не удалось загрузить пользователей'}
        </Banner>
      ) : null}

      {!users.isLoading && !users.error && (users.data?.users.length ?? 0) === 0 ? (
        <EmptyState
          title="Пользователей не найдено"
          description="Измените фильтры или создайте пользователя."
        />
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
