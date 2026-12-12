import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/format';

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

const BUTTON_STYLES: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-primary-foreground hover:bg-primary-hover disabled:bg-primary-disabled',
  secondary: 'border border-input bg-surface text-foreground-soft hover:bg-accent disabled:text-faint',
  danger: 'bg-danger text-danger-foreground hover:bg-danger-hover disabled:bg-danger-disabled',
  ghost: 'text-foreground-soft hover:bg-accent disabled:text-faint',
};

const BUTTON_SIZES = {
  default: 'h-10 px-4',
  // Компактная кнопка в строке таблицы или дерева: не растягивает строку.
  sm: 'h-8 px-2 text-xs',
} as const;

export interface ButtonProps extends ComponentProps<'button'> {
  variant?: ButtonVariant;
  size?: keyof typeof BUTTON_SIZES;
  loading?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'default',
  loading,
  className,
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type="button"
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        'disabled:cursor-not-allowed',
        BUTTON_SIZES[size],
        BUTTON_STYLES[variant],
        className,
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Spinner className="size-4" /> : null}
      {children}
    </button>
  );
}

// Невалидное поле красится по aria-invalid: формы выставляют его из ошибок react-hook-form.
const FIELD_CLASS =
  'w-full rounded-md border border-input bg-surface text-sm outline-none focus:border-input-focus focus:ring-2 focus:ring-ring disabled:bg-accent aria-invalid:border-danger';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(FIELD_CLASS, 'h-10 px-3', className)} {...props} />;
}

export function Select({ className, children, ...props }: ComponentProps<'select'>) {
  return (
    <select className={cn(FIELD_CLASS, 'h-10 px-2', className)} {...props}>
      {children}
    </select>
  );
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={cn(FIELD_CLASS, 'px-3 py-2', className)} {...props} />;
}

export function Label({ htmlFor, children }: { htmlFor?: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1 block text-sm font-medium text-foreground-soft">
      {children}
    </label>
  );
}

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1 text-sm text-danger">{message}</p>;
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

export function Checkbox({ className, ...props }: ComponentProps<'input'>) {
  return <input type="checkbox" className={cn('size-4 rounded border-input', className)} {...props} />;
}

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

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold text-foreground">{title}</h1>
        {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

type BadgeTone = 'slate' | 'green' | 'red' | 'amber';

const BADGE_TONES: Record<BadgeTone, string> = {
  slate: 'bg-accent text-foreground-soft',
  green: 'bg-success-soft text-success-text',
  red: 'bg-danger-soft text-danger-text',
  amber: 'bg-warning-soft text-warning-text',
};

export function Badge({ children, tone = 'slate' }: { children: ReactNode; tone?: BadgeTone }) {
  return <span className={cn('inline-flex rounded px-1.5 py-0.5 text-xs', BADGE_TONES[tone])}>{children}</span>;
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('rounded-lg border border-border bg-surface shadow-sm', className)}>{children}</div>;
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

/** Строка фильтров на фоне страницы, как в эталоне: без карточки, выравнивание по нижнему краю полей. */
export function FilterBar({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('mb-3 flex flex-wrap items-end gap-2', className)}>{children}</div>;
}

export function FilterField({
  label,
  htmlFor,
  className,
  children,
}: {
  label: string;
  htmlFor?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1 block text-xs text-muted-foreground">
        {label}
      </label>
      {children}
    </div>
  );
}

export function Pagination({
  total,
  page,
  pages,
  onPrev,
  onNext,
}: {
  total: number;
  page: number;
  pages: number;
  onPrev: () => void;
  onNext: () => void;
}) {
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-foreground-soft">
      <span>
        Всего: {total} · страница {page} из {pages}
      </span>
      <div className="flex gap-2">
        <Button variant="secondary" disabled={page <= 1} onClick={onPrev}>
          Назад
        </Button>
        <Button variant="secondary" disabled={page >= pages} onClick={onNext}>
          Вперёд
        </Button>
      </div>
    </div>
  );
}

export function Table({
  minWidth,
  className,
  children,
}: {
  minWidth?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn('overflow-x-auto rounded-lg border border-border bg-surface shadow-sm', className)}>
      <table className={cn('w-full text-sm', minWidth)}>{children}</table>
    </div>
  );
}

export function TableHead({ children }: { children: ReactNode }) {
  return <thead className="bg-muted text-left">{children}</thead>;
}
