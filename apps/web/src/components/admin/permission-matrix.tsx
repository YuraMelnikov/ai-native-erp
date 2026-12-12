'use client';

import { ACCESS_LEVELS, compareLevels, type AccessLevel } from '@erp/shared';
import type { ModuleDefinition, RolePermissionView } from '@/lib/types';

const LEVEL_LABELS: Record<AccessLevel, string> = {
  none: 'нет',
  view: 'просмотр',
  edit: 'изменение',
  full: 'полный',
};

/** Не-full админ не может выдать роль своего уровня или выше (ТЗ §8). */
function allowedLevels(actorLevel: AccessLevel): AccessLevel[] {
  if (actorLevel === 'full') return [...ACCESS_LEVELS];
  if (actorLevel === 'edit') return ACCESS_LEVELS.filter((level) => compareLevels(level, 'edit') < 0);
  return ['none'];
}

export function PermissionMatrix({
  modules,
  permissions,
  unknown,
  actorLevel,
  onChange,
}: {
  modules: ModuleDefinition[];
  permissions: Record<string, AccessLevel>;
  unknown: RolePermissionView[];
  actorLevel: AccessLevel;
  onChange: (moduleKey: string, level: AccessLevel) => void;
}) {
  const allowed = allowedLevels(actorLevel);

  return (
    <div className="overflow-x-auto rounded-md border border-border">
      <table className="w-full min-w-[520px] text-sm">
        <thead className="bg-muted text-left text-xs uppercase text-muted-foreground">
          <tr>
            <th className="px-3 py-2 font-medium">Модуль</th>
            {ACCESS_LEVELS.map((level) => (
              <th key={level} className="px-2 py-2 text-center font-medium">
                {LEVEL_LABELS[level]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {modules.map((module) => {
            const current = permissions[module.key] ?? 'none';
            return (
              <tr key={module.key} className="border-t border-accent">
                <td className="px-3 py-2 font-medium text-foreground-soft">{module.title}</td>
                {ACCESS_LEVELS.map((level) => (
                  <td key={level} className="px-2 py-2 text-center">
                    <input
                      type="radio"
                      name={`permission-${module.key}`}
                      value={level}
                      checked={current === level}
                      disabled={!allowed.includes(level)}
                      aria-label={`${module.title}: ${LEVEL_LABELS[level]}`}
                      onChange={() => onChange(module.key, level)}
                      className="h-4 w-4 accent-primary disabled:opacity-40"
                    />
                  </td>
                ))}
              </tr>
            );
          })}
          {unknown.map((permission) => (
            <tr key={permission.moduleKey} className="border-t border-warning-border bg-warning-surface">
              <td className="px-3 py-2">
                <span className="font-mono text-xs">{permission.moduleKey}</span>
                <span className="ml-2 rounded bg-warning-border px-1 text-xs text-warning-emphasis">
                  неизвестный ключ
                </span>
              </td>
              <td colSpan={ACCESS_LEVELS.length} className="px-3 py-2 text-xs text-warning-text">
                Уровень {LEVEL_LABELS[permission.level]} не учитывается в правах и исчезнет при сохранении
                матрицы.
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {allowed.length === 1 ? (
        <p className="px-3 py-2 text-xs text-muted-foreground">Недостаточно прав для изменения матрицы.</p>
      ) : null}
    </div>
  );
}
