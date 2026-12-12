'use client';

import { Badge, Checkbox } from '@/components/ui';
import { hintId, type FieldState } from '@/lib/field-access';
import type { DepartmentView, RoleView } from '@/lib/types';

export interface DepartmentOption {
  id: string;
  name: string;
  depth: number;
  archived: boolean;
}

export function flattenDepartments(
  nodes: Array<DepartmentView & { children: unknown[] }>,
  depth = 0,
  result: DepartmentOption[] = [],
): DepartmentOption[] {
  for (const node of nodes) {
    result.push({ id: node.id, name: node.name, depth, archived: Boolean(node.archivedAt) });
    flattenDepartments(node.children as Array<DepartmentView & { children: unknown[] }>, depth + 1, result);
  }
  return result;
}

/** Причины блокировки под полем; id строки — `${prefix}-${индекс}`, на него ссылаются поля через aria-describedby. */
export function Hints({ prefix, items }: { prefix: string; items: string[] }) {
  return (
    <>
      {items.map((hint, index) => (
        <p key={hint} id={`${prefix}-${index}`} className="mt-1 text-xs text-muted-foreground">
          {hint}
        </p>
      ))}
    </>
  );
}

export function FieldMessages({ messages }: { messages: string[] }) {
  if (messages.length === 0) return null;
  return (
    <ul role="alert" className="mt-1 space-y-0.5 text-sm text-danger">
      {messages.map((message) => (
        <li key={message}>{message}</li>
      ))}
    </ul>
  );
}

export function RolesField({
  roles,
  selected,
  onToggle,
  state,
  hints,
  hintPrefix,
  disabledIds,
  reasons,
}: {
  roles: RoleView[];
  selected: readonly string[];
  onToggle: (roleId: string, checked: boolean) => void;
  state: FieldState;
  hints: string[];
  hintPrefix: string;
  disabledIds?: ReadonlySet<string>;
  reasons?: ReadonlyMap<string, string>;
}) {
  return (
    <fieldset
      disabled={state.disabled}
      aria-describedby={hintId(hintPrefix, hints, state)}
      className="rounded-md border border-border p-3"
    >
      <legend className="px-1 text-sm font-medium text-foreground-soft">Роли</legend>
      <p className="mb-2 text-xs text-muted-foreground">
        Права по активным ролям суммируются: действует максимальный уровень.
      </p>
      {roles.length === 0 ? <p className="text-sm text-muted-foreground">Ролей нет.</p> : null}
      <div className="grid gap-1 sm:grid-cols-2">
        {roles.map((role) => {
          const reason = reasons?.get(role.id);
          return (
            <div key={role.id}>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={selected.includes(role.id)}
                  disabled={disabledIds?.has(role.id) ?? false}
                  aria-describedby={reason ? `${hintPrefix}-role-${role.id}` : undefined}
                  onChange={(event) => onToggle(role.id, event.target.checked)}
                />
                <span>{role.name}</span>
                {!role.isActive ? <Badge tone="slate">выключена</Badge> : null}
              </label>
              {reason ? (
                <p id={`${hintPrefix}-role-${role.id}`} className="ml-6 text-xs text-muted-foreground">
                  {reason}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>
      <Hints prefix={hintPrefix} items={hints} />
    </fieldset>
  );
}

export function DepartmentsField({
  departments,
  selected,
  allDepartments,
  onToggle,
  onAllChange,
  state,
  allState,
  hints,
  hintPrefix,
}: {
  departments: DepartmentOption[];
  selected: readonly string[];
  allDepartments: boolean;
  onToggle: (departmentId: string, checked: boolean) => void;
  onAllChange: (checked: boolean) => void;
  state: FieldState;
  allState: FieldState;
  hints: string[];
  hintPrefix: string;
}) {
  return (
    <fieldset
      disabled={state.disabled}
      aria-describedby={hintId(hintPrefix, hints, state)}
      className="rounded-md border border-border p-3"
    >
      <legend className="px-1 text-sm font-medium text-foreground-soft">Подразделения</legend>
      <label className="mb-2 flex items-center gap-2 text-sm font-normal">
        <Checkbox
          checked={allDepartments}
          disabled={allState.disabled}
          aria-describedby={hintId(hintPrefix, hints, allState)}
          onChange={(event) => onAllChange(event.target.checked)}
        />
        Все подразделения
      </label>
      <p className="mb-2 text-xs text-muted-foreground">
        Даёт видимость данных всех подразделений; выбор ниже игнорируется.
      </p>
      <div className="space-y-1">
        {departments.map((department) => (
          <label
            key={department.id}
            className="flex items-center gap-2 text-sm"
            style={{ paddingLeft: `${department.depth * 16}px` }}
          >
            <Checkbox
              checked={selected.includes(department.id)}
              disabled={allDepartments}
              onChange={(event) => onToggle(department.id, event.target.checked)}
            />
            <span>{department.name}</span>
            {department.archived ? <Badge tone="amber">архив</Badge> : null}
          </label>
        ))}
      </div>
      <Hints prefix={hintPrefix} items={hints} />
    </fieldset>
  );
}
