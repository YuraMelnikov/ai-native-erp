'use client';

import {
  ACCESS_LEVELS,
  ACCESS_LEVEL_TITLES,
  isPermissionAssignable,
  type AccessLevel,
  type AccessLevels,
} from '@erp/shared';
import type { ModuleDefinition, RolePermissionView } from '@/lib/types';

export function PermissionMatrix({
  modules,
  permissions,
  unknown,
  levels,
  onChange,
}: {
  modules: ModuleDefinition[];
  permissions: Record<string, AccessLevel>;
  unknown: RolePermissionView[];
  levels: AccessLevels;
  onChange: (moduleKey: string, level: AccessLevel) => void;
}) {
  // Тот же предикат, что проверяет сервер: не-full не выдаёт уровни выше своих и admin: edit/full.
  const locked = (moduleKey: string, level: AccessLevel) => !isPermissionAssignable(levels, moduleKey, level);
  const hasLocked = modules.some((module) => ACCESS_LEVELS.some((level) => locked(module.key, level)));

  return (
    <div className="overflow-x-auto rounded-md border border-border">
      <table className="w-full min-w-[520px] text-sm">
        <thead className="bg-muted text-left">
          <tr>
            <th className="px-3 py-2 font-medium">Модуль</th>
            {ACCESS_LEVELS.map((level) => (
              <th key={level} className="px-2 py-2 text-center font-medium">
                {ACCESS_LEVEL_TITLES[level]}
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
                      disabled={locked(module.key, level)}
                      aria-label={`${module.title}: ${ACCESS_LEVEL_TITLES[level]}`}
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
                Уровень {ACCESS_LEVEL_TITLES[permission.level]} не учитывается в правах и исчезнет при сохранении
                матрицы.
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {hasLocked ? <p className="px-3 py-2 text-xs text-muted-foreground">Уровни выше ваших недоступны.</p> : null}
    </div>
  );
}
