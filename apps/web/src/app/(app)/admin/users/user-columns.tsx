'use client';

import type { LegacyColumnDef } from '@tanstack/react-table/legacy';
import { Badge, Button } from '@/components/ui';
import { formatDateTime } from '@/lib/format';
import type { UserView } from '@/lib/types';

export interface UserColumnActions {
  edit: (user: UserView) => void;
  resetPassword: (user: UserView) => void;
  sessions: (user: UserView) => void;
  activity: (user: UserView) => void;
}

export function userColumns(
  departmentNames: Map<string, string>,
  actions: UserColumnActions,
): LegacyColumnDef<UserView>[] {
  return [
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
              <span className="text-xs text-muted-foreground">+{row.original.departmentIds.length - 3}</span>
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
              onClick={() => actions.edit(user)}
            >
              Изменить
            </Button>
            <Button
              variant="ghost"
              className="px-2 py-1 text-xs"
              disabled={!user.actions.resetPassword.allowed}
              title={user.actions.resetPassword.reason ?? undefined}
              onClick={() => actions.resetPassword(user)}
            >
              Пароль
            </Button>
            <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => actions.sessions(user)}>
              Сессии
            </Button>
            <Button
              variant="ghost"
              className="px-2 py-1 text-xs"
              disabled={!activityPermit.allowed}
              title={activityPermit.reason ?? undefined}
              onClick={() => actions.activity(user)}
            >
              {user.isActive ? 'Выключить' : 'Включить'}
            </Button>
          </div>
        );
      },
    },
  ];
}

