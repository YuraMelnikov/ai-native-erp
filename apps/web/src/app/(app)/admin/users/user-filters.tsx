'use client';

import { Button, FilterBar, FilterField, Input, Select } from '@/components/ui';
import type { DepartmentView, RoleView } from '@/lib/types';

export interface Filters {
  search: string;
  isActive: 'all' | 'true' | 'false';
  roleId: string;
  departmentId: string;
  page: number;
}

export const INITIAL_FILTERS: Filters = {
  search: '',
  isActive: 'all',
  roleId: '',
  departmentId: '',
  page: 1,
};

export function UsersFilterBar({
  filters,
  searchInput,
  roleOptions,
  departmentOptions,
  onSearchInput,
  onFiltersChange,
}: {
  filters: Filters;
  searchInput: string;
  roleOptions: readonly RoleView[];
  departmentOptions: readonly DepartmentView[];
  onSearchInput: (value: string) => void;
  onFiltersChange: (update: (current: Filters) => Filters) => void;
}) {
  return (
    <FilterBar>
      <FilterField label="Поиск" htmlFor="user-search">
        <Input
          id="user-search"
          placeholder="Логин или ФИО"
          value={searchInput}
          onChange={(event) => onSearchInput(event.target.value)}
          className="w-56"
        />
      </FilterField>

      <FilterField label="Активность" htmlFor="filter-active">
        <Select
          id="filter-active"
          value={filters.isActive}
          onChange={(event) =>
            onFiltersChange((current) => ({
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
          onChange={(event) => onFiltersChange((current) => ({ ...current, roleId: event.target.value, page: 1 }))}
          className="w-48"
        >
          <option value="">Все роли</option>
          {roleOptions.map((role) => (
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
            onFiltersChange((current) => ({ ...current, departmentId: event.target.value, page: 1 }))
          }
          className="w-48"
        >
          <option value="">Все подразделения</option>
          {departmentOptions.map((department) => (
            <option key={department.id} value={department.id}>
              {department.name}
            </option>
          ))}
        </Select>
      </FilterField>

      <Button
        variant="ghost"
        onClick={() => {
          onFiltersChange(() => INITIAL_FILTERS);
          onSearchInput('');
        }}
      >
        Сбросить
      </Button>
    </FilterBar>
  );
}
