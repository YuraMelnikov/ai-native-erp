'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Badge, Button, EmptyState, Input, PageHeader, Select, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import type { AuditEventView } from '@/lib/types';
import { useMe } from '@/lib/use-me';

const PAGE_SIZE = 50;

const ACTION_LABELS: Record<string, string> = {
  create: 'создание',
  update: 'изменение',
  reset_password: 'сброс пароля',
  revoke_sessions: 'завершение сессий',
};

const ENTITY_LABELS: Record<string, string> = {
  department: 'подразделение',
  role: 'роль',
  user: 'пользователь',
};

interface Filters {
  entity: string;
  actorId: string;
  from: string;
  to: string;
  page: number;
}

const INITIAL_FILTERS: Filters = { entity: '', actorId: '', from: '', to: '', page: 1 };

function toIso(value: string): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function JsonBlock({ value }: { value: unknown }) {
  if (value === null || value === undefined) return <span className="text-xs text-slate-400">—</span>;
  return (
    <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded bg-slate-50 p-2 text-xs">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

function EventRow({ event }: { event: AuditEventView }) {
  return (
    <tr className="border-t border-slate-100 align-top">
      <td className="whitespace-nowrap px-3 py-2 text-xs text-slate-500">{formatDateTime(event.createdAt)}</td>
      <td className="px-3 py-2">
        <p className="text-sm font-medium">{event.actor.fullName}</p>
        <p className="font-mono text-xs text-slate-500">{event.actor.login}</p>
      </td>
      <td className="px-3 py-2">
        <Badge>{ACTION_LABELS[event.action] ?? event.action}</Badge>
        <p className="mt-1 text-xs text-slate-500">
          {ENTITY_LABELS[event.entity] ?? event.entity}
          <span className="ml-1 font-mono">{event.entityId.slice(0, 8)}</span>
        </p>
      </td>
      <td className="px-3 py-2">
        <details>
          <summary className="cursor-pointer text-xs text-slate-600">Было / стало</summary>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <div>
              <p className="mb-1 text-xs font-medium text-slate-500">Было</p>
              <JsonBlock value={event.before} />
            </div>
            <div>
              <p className="mb-1 text-xs font-medium text-slate-500">Стало</p>
              <JsonBlock value={event.after} />
            </div>
          </div>
        </details>
      </td>
    </tr>
  );
}

export default function AuditPage() {
  const me = useMe();
  const [filters, setFilters] = useState<Filters>(INITIAL_FILTERS);
  const adminLevel = me.data?.modules.find((module) => module.key === 'admin')?.level ?? 'none';
  const isFull = adminLevel === 'full';

  const audit = useQuery({
    queryKey: ['audit', filters],
    queryFn: () =>
      api.audit.list({
        ...(filters.entity ? { entity: filters.entity } : {}),
        ...(filters.actorId ? { actorId: filters.actorId } : {}),
        ...(toIso(filters.from) ? { from: toIso(filters.from) } : {}),
        ...(toIso(filters.to) ? { to: toIso(filters.to) } : {}),
        page: filters.page,
        pageSize: PAGE_SIZE,
      }),
    enabled: isFull,
  });
  const users = useQuery({ queryKey: ['users', 'audit-actors'], queryFn: () => api.users.list({ pageSize: 100 }), enabled: isFull });

  if (!isFull) {
    return (
      <div>
        <PageHeader title="Журнал аудита" />
        <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">
          Журнал доступен только администратору с полным доступом (admin: full).
        </p>
      </div>
    );
  }

  const total = audit.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div>
      <PageHeader
        title="Журнал аудита"
        description="Кто, что и когда изменил. Пароли и токены в журнал не попадают."
      />

      <div className="mb-3 flex flex-wrap items-end gap-2 rounded-lg border border-slate-200 bg-white p-3">
        <div>
          <label htmlFor="audit-entity" className="mb-1 block text-xs text-slate-500">
            Сущность
          </label>
          <Select
            id="audit-entity"
            value={filters.entity}
            className="w-44"
            onChange={(event) => setFilters((current) => ({ ...current, entity: event.target.value, page: 1 }))}
          >
            <option value="">Все</option>
            <option value="department">Подразделения</option>
            <option value="role">Роли</option>
            <option value="user">Пользователи</option>
          </Select>
        </div>
        <div>
          <label htmlFor="audit-actor" className="mb-1 block text-xs text-slate-500">
            Автор
          </label>
          <Select
            id="audit-actor"
            value={filters.actorId}
            className="w-56"
            onChange={(event) => setFilters((current) => ({ ...current, actorId: event.target.value, page: 1 }))}
          >
            <option value="">Все</option>
            {(users.data?.users ?? []).map((user) => (
              <option key={user.id} value={user.id}>
                {user.fullName} ({user.login})
              </option>
            ))}
          </Select>
        </div>
        <div>
          <label htmlFor="audit-from" className="mb-1 block text-xs text-slate-500">
            С
          </label>
          <Input
            id="audit-from"
            type="datetime-local"
            value={filters.from}
            className="w-48"
            onChange={(event) => setFilters((current) => ({ ...current, from: event.target.value, page: 1 }))}
          />
        </div>
        <div>
          <label htmlFor="audit-to" className="mb-1 block text-xs text-slate-500">
            По
          </label>
          <Input
            id="audit-to"
            type="datetime-local"
            value={filters.to}
            className="w-48"
            onChange={(event) => setFilters((current) => ({ ...current, to: event.target.value, page: 1 }))}
          />
        </div>
        <Button variant="ghost" onClick={() => setFilters(INITIAL_FILTERS)}>
          Сбросить
        </Button>
      </div>

      {audit.isLoading ? <Spinner /> : null}
      {audit.error ? (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">
          {audit.error instanceof Error ? audit.error.message : 'Не удалось загрузить журнал'}
        </p>
      ) : null}

      {!audit.isLoading && !audit.error && (audit.data?.events.length ?? 0) === 0 ? (
        <EmptyState title="Событий нет" description="Измените фильтры или дождитесь изменений в системе." />
      ) : null}

      {(audit.data?.events.length ?? 0) > 0 ? (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full min-w-[920px] text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2 font-medium">Когда</th>
                <th className="px-3 py-2 font-medium">Автор</th>
                <th className="px-3 py-2 font-medium">Событие</th>
                <th className="px-3 py-2 font-medium">Изменения</th>
              </tr>
            </thead>
            <tbody>
              {audit.data?.events.map((event) => (
                <EventRow key={event.id} event={event} />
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
    </div>
  );
}
