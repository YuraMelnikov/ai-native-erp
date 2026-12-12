'use client';

import { AUDIT_ENTITIES, AUDIT_ENTITY_TITLES, hasAccess } from '@erp/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { AuditRow } from '@/components/admin/audit-row';
import {
  Banner,
  Button,
  Card,
  EmptyState,
  FilterBar,
  FilterField,
  Input,
  Loading,
  PageHeader,
  Pagination,
  Select,
} from '@/components/ui';
import { levelsOf } from '@/lib/access';
import { api } from '@/lib/api';
import { dayEndIso, dayStartIso } from '@/lib/audit-view';
import { useMe } from '@/hooks/use-me';

const PAGE_SIZE = 50;

interface Filters {
  entity: string;
  actorId: string;
  from: string;
  to: string;
  page: number;
}

const INITIAL_FILTERS: Filters = { entity: '', actorId: '', from: '', to: '', page: 1 };

export default function AuditPage() {
  const me = useMe();
  const [filters, setFilters] = useState<Filters>(INITIAL_FILTERS);
  const levels = levelsOf(me.data?.modules ?? []);
  const isFull = hasAccess(levels, 'admin', 'full');
  const from = dayStartIso(filters.from);
  const to = dayEndIso(filters.to);

  const audit = useQuery({
    queryKey: ['audit', filters],
    queryFn: () =>
      api.audit.list({
        ...(filters.entity ? { entity: filters.entity } : {}),
        ...(filters.actorId ? { actorId: filters.actorId } : {}),
        ...(from ? { from } : {}),
        ...(to ? { to } : {}),
        page: filters.page,
        pageSize: PAGE_SIZE,
      }),
    placeholderData: keepPreviousData,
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
  const events = audit.data?.events ?? [];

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
            {AUDIT_ENTITIES.map((entity) => (
              <option key={entity} value={entity}>
                {AUDIT_ENTITY_TITLES[entity]}
              </option>
            ))}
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
            type="date"
            value={filters.from}
            className="w-40"
            onChange={(event) => setFilters((current) => ({ ...current, from: event.target.value, page: 1 }))}
          />
        </FilterField>
        <FilterField label="По" htmlFor="audit-to">
          <Input
            id="audit-to"
            type="date"
            value={filters.to}
            className="w-40"
            onChange={(event) => setFilters((current) => ({ ...current, to: event.target.value, page: 1 }))}
          />
        </FilterField>
        <Button variant="ghost" onClick={() => setFilters(INITIAL_FILTERS)}>
          Сбросить
        </Button>
      </FilterBar>

      {audit.isLoading ? <Loading /> : null}
      {audit.error ? (
        <Banner tone="danger">
          {audit.error instanceof Error ? audit.error.message : 'Не удалось загрузить журнал'}
        </Banner>
      ) : null}

      {!audit.isLoading && !audit.error && events.length === 0 ? (
        <EmptyState title="Событий нет" description="Измените фильтры или дождитесь изменений в системе." />
      ) : null}

      {events.length > 0 ? (
        <Card className="p-3">
          <ul className="divide-y divide-accent">
            {events.map((event) => (
              <AuditRow key={event.id} item={event} />
            ))}
          </ul>
        </Card>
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
