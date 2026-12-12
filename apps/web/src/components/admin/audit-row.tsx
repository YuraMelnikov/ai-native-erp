'use client';

import { AUDIT_ENTITY_TITLES, type AuditEntity } from '@erp/shared';
import { useState } from 'react';
import { actionTitle, changedFields, formatValue } from '@/lib/audit-view';
import { formatDateTime } from '@/lib/format';
import type { AuditEventView } from '@/lib/types';

/** Строка журнала; «было/стало» раскрывается по клику, чтобы список оставался читаемым. */
export function AuditRow({ item }: { item: AuditEventView }) {
  const [open, setOpen] = useState(false);
  const changes = changedFields(item.before, item.after);
  return (
    <li className="py-2" data-testid="audit-row">
      <button
        type="button"
        className="flex w-full flex-wrap items-baseline gap-x-3 gap-y-1 text-left"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="w-36 shrink-0 text-xs text-muted-foreground">{formatDateTime(item.createdAt)}</span>
        <span className="font-medium">{actionTitle(item.action)}</span>
        <span className="text-sm text-foreground-soft">
          {AUDIT_ENTITY_TITLES[item.entity as AuditEntity] ?? item.entity}
        </span>
        <span className="ml-auto text-sm text-foreground-soft">{item.actor.fullName}</span>
      </button>
      {open ? (
        <div className="mt-2 overflow-x-auto rounded-md bg-muted p-2">
          {changes.length === 0 ? (
            <p className="text-sm text-muted-foreground">Без изменений полей.</p>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-muted-foreground">
                  <th className="px-2 py-1 font-medium">Поле</th>
                  <th className="px-2 py-1 font-medium">Было</th>
                  <th className="px-2 py-1 font-medium">Стало</th>
                </tr>
              </thead>
              <tbody>
                {changes.map((change) => (
                  <tr key={change.key} className="border-t border-border align-top">
                    <td className="px-2 py-1 font-mono">{change.key}</td>
                    <td className="break-all px-2 py-1 text-danger-text">{formatValue(change.before)}</td>
                    <td className="break-all px-2 py-1 text-success-text">{formatValue(change.after)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="mt-1 text-xs text-faint">id: {item.entityId}</p>
        </div>
      ) : null}
    </li>
  );
}
