'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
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
  if (value === null || value === undefined) return <span className="text-xs text-faint">—</span>;
  return (
    <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded bg-muted p-2 text-xs">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

function EventRow({ event }: { event: AuditEventView }) {
  return (
    <tr className="border-t border-accent align-top">
      <td className="whitespace-nowrap px-3 py-2 text-xs text-muted-foreground">
        {formatDateTime(event.createdAt)}
      </td>
      <td className="px-3 py-2">
        <p className="text-sm font-medium">{event.actor.fullName}</p>
        <p className="font-mono text-xs text-muted-foreground">{event.actor.login}</p>
      </td>
      <td className="px-3 py-2">
        <Badge>{ACTION_LABELS[event.action] ?? event.action}</Badge>
        <p className="mt-1 text-xs text-muted-foreground">
          {ENTITY_LABELS[event.entity] ?? event.entity}
          <span className="ml-1 font-mono">{event.entityId.slice(0, 8)}</span>
        </p>
      </td>
      <td className="px-3 py-2">
        <details>
          <summary className="cursor-pointer text-xs text-foreground-soft">Было / стало</summary>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <div>
              <p className="mb-1 text-xs font-medium text-muted-foreground">Было</p>
              <JsonBlock value={event.before} />
            </div>
            <div>
              <p className="mb-1 text-xs font-medium text-muted-foreground">Стало</p>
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
  const users = useQuery({
    queryKey: ['users', 'audit-actors'],
    queryFn: () => api.users.list({ pageSize: 100 }),
    enabled: isFull,
  });

  if (!isFull) {
    return (
      <div>
        <PageHeader title="Журнал аудита" />
        <Banner tone="warning">Журнал доступен только администратору с полным доступом (admin: full).</Banner>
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

      <FilterBar>
        <FilterField label="Сущность" htmlFor="audit-entity">
          <Select
            id="audit-entity"
            value={filters.entity}
            className="w-44"
            onChange={(event) =>
              setFilters((current) => ({ ...current, entity: event.target.value, page: 1 }))
            }
          >
            <option value="">Все</option>
            <option value="department">Подразделения</option>
            <option value="role">Роли</option>
            <option value="user">Пользователи</option>
          </Select>
        </FilterField>
        <FilterField label="Автор" htmlFor="audit-actor">
          <Select
            id="audit-actor"
            value={filters.actorId}
            className="w-56"
            onChange={(event) =>
              setFilters((current) => ({ ...current, actorId: event.target.value, page: 1 }))
            }
          >
            <option value="">Все</option>
            {(users.data?.users ?? []).map((user) => (
              <option key={user.id} value={user.id}>
                {user.fullName} ({user.login})
              </option>
            ))}
          </Select>
        </FilterField>
        <FilterField label="С" htmlFor="audit-from">
          <Input
            id="audit-from"
            type="datetime-local"
            value={filters.from}
            className="w-48"
            onChange={(event) => setFilters((current) => ({ ...current, from: event.target.value, page: 1 }))}
          />
        </FilterField>
        <FilterField label="По" htmlFor="audit-to">
          <Input
            id="audit-to"
            type="datetime-local"
            value={filters.to}
            className="w-48"
            onChange={(event) => setFilters((current) => ({ ...current, to: event.target.value, page: 1 }))}
          />
        </FilterField>
        <Button variant="ghost" onClick={() => setFilters(INITIAL_FILTERS)}>
          Сбросить
        </Button>
      </FilterBar>

      {audit.isLoading ? <Spinner /> : null}
      {audit.error ? (
        <Banner tone="danger">
          {audit.error instanceof Error ? audit.error.message : 'Не удалось загрузить журнал'}
        </Banner>
      ) : null}

      {!audit.isLoading && !audit.error && (audit.data?.events.length ?? 0) === 0 ? (
        <EmptyState title="Событий нет" description="Измените фильтры или дождитесь изменений в системе." />
      ) : null}

      {(audit.data?.events.length ?? 0) > 0 ? (
        <Table minWidth="min-w-[920px]">
          <TableHead>
            <tr>
              <th className="px-3 py-2 font-medium">Когда</th>
              <th className="px-3 py-2 font-medium">Автор</th>
              <th className="px-3 py-2 font-medium">Событие</th>
              <th className="px-3 py-2 font-medium">Изменения</th>
            </tr>
          </TableHead>
          <tbody>
            {audit.data?.events.map((event) => (
              <EventRow key={event.id} event={event} />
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
    </div>
  );
}
