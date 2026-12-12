import type { ReactNode } from 'react';
import { cn } from '@/lib/format';

/** Индикатор загрузки: кольцо в цвет текущего текста, как в эталоне. */
export function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent', className)}
    />
  );
}

/** Строка загрузки: спиннер и подпись, слева — как `Loading` в эталоне. */
export function Loading({ label = 'Загрузка…', className }: { label?: string; className?: string }) {
  return (
    <div role="status" className={cn('flex items-center gap-2 py-8 text-muted-foreground', className)}>
      <Spinner className="size-5" />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <div className="rounded-md border border-dashed border-input p-8 text-center">
      <p className="font-medium text-foreground-soft">{title}</p>
      {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
    </div>
  );
}

/**
 * Ошибки формы одним блоком: все сразу, а не первая. Ошибка объявляется срочно (`alert`),
 * информационное сообщение — спокойно (`status`), чтобы скринридер не читал его как сбой.
 */
export function Alert({
  messages,
  tone = 'error',
  className,
}: {
  messages: string[];
  tone?: 'error' | 'info';
  className?: string;
}) {
  if (messages.length === 0) return null;
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'rounded-md border px-3 py-2 text-sm',
        tone === 'error'
          ? 'border-danger-border bg-danger-surface text-danger-text'
          : 'border-info-border bg-info-surface text-info-text',
        className,
      )}
    >
      {messages.length === 1 ? (
        messages[0]
      ) : (
        <ul className="list-disc space-y-0.5 pl-4">
          {messages.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

type BannerTone = 'danger' | 'warning' | 'info' | 'success';

const BANNER_TONES: Record<BannerTone, string> = {
  danger: 'border-danger-border bg-danger-surface text-danger-text',
  warning: 'border-warning-border bg-warning-surface text-warning-text',
  info: 'border-info-border bg-info-surface text-info-text',
  success: 'border-success-border bg-success-soft text-success-text',
};

export function Banner({
  tone = 'info',
  className,
  children,
}: {
  tone?: BannerTone;
  className?: string;
  children: ReactNode;
}) {
  return <p className={cn('rounded-md border p-3 text-sm', BANNER_TONES[tone], className)}>{children}</p>;
}
