import { ACCESS_LEVEL_TITLES, type AccessLevel } from '@erp/shared';
import { cn } from '@/lib/format';

export interface AccessLevelEntry {
  key: string;
  title: string;
  level: AccessLevel;
}

/** Компактная сводка «модуль → уровень»: что реально получается из выбора в форме. */
export function AccessLevelsPanel({
  title,
  entries,
  hint,
  warning,
  className,
}: {
  title: string;
  entries: readonly AccessLevelEntry[];
  hint?: string;
  warning?: string;
  className?: string;
}) {
  return (
    <aside
      className={cn('rounded-md border border-border bg-muted p-3 text-sm', className)}
      aria-label={title}
    >
      <p className="font-medium text-foreground-soft">{title}</p>
      {warning ? <p className="mt-1 text-xs text-warning-text">{warning}</p> : null}
      <ul className="mt-2 space-y-1">
        {entries.map((entry) => (
          <li key={entry.key} className="flex items-center justify-between gap-2">
            <span className="text-foreground-soft">{entry.title}</span>
            <span className={entry.level === 'none' ? 'text-faint' : 'font-medium text-foreground'}>
              {ACCESS_LEVEL_TITLES[entry.level]}
            </span>
          </li>
        ))}
      </ul>
      {hint ? <p className="mt-2 border-t border-border pt-2 text-xs text-muted-foreground">{hint}</p> : null}
    </aside>
  );
}
