import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/format';

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

const BUTTON_STYLES: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-primary-foreground hover:bg-primary-hover disabled:bg-primary-disabled',
  secondary: 'border border-input bg-surface text-foreground-soft hover:bg-accent disabled:text-faint',
  danger: 'bg-danger text-danger-foreground hover:bg-danger-hover disabled:bg-danger-disabled',
  ghost: 'text-foreground-soft hover:bg-accent disabled:text-faint',
};

export interface ButtonProps extends ComponentProps<'button'> {
  variant?: ButtonVariant;
  loading?: boolean;
}

export function Button({
  variant = 'primary',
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
        'inline-flex items-center justify-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition disabled:cursor-not-allowed',
        BUTTON_STYLES[variant],
        className,
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : null}
      {children}
    </button>
  );
}

const FIELD_CLASS =
  'w-full rounded-md border border-input bg-surface px-3 py-1.5 text-sm outline-none focus:border-input-focus focus:ring-2 focus:ring-ring disabled:bg-accent';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(FIELD_CLASS, className)} {...props} />;
}

export function Select({ className, children, ...props }: ComponentProps<'select'>) {
  return (
    <select className={cn(FIELD_CLASS, className)} {...props}>
      {children}
    </select>
  );
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={cn(FIELD_CLASS, className)} {...props} />;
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

/** Ошибки формы одним блоком: все сразу, а не первая. */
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
      role="alert"
      className={cn(
        'rounded-md border px-3 py-2 text-sm',
        tone === 'error' ? 'border-danger/40 bg-danger-surface text-danger-text' : 'bg-muted text-foreground-soft',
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
  return (
    <input
      type="checkbox"
      className={cn('h-4 w-4 rounded border-input accent-primary', className)}
      {...props}
    />
  );
}

export function Spinner({ label = 'Загрузка…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 p-8 text-sm text-muted-foreground" role="status">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-faint border-t-transparent" />
      {label}
    </div>
  );
}

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <div className="rounded-lg border border-dashed border-input bg-surface p-8 text-center">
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
  return (
    <span className={cn('inline-flex rounded-full px-2 py-0.5 text-xs font-medium', BADGE_TONES[tone])}>
      {children}
    </span>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('rounded-lg border border-border bg-surface', className)}>{children}</div>;
}

type BannerTone = 'danger' | 'warning' | 'info' | 'success';

const BANNER_TONES: Record<BannerTone, string> = {
  danger: 'bg-danger-surface text-danger-text',
  warning: 'bg-warning-surface text-warning-text',
  info: 'bg-muted text-foreground-soft',
  success: 'bg-success-soft text-success-text',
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
  return <p className={cn('rounded-md p-3 text-sm', BANNER_TONES[tone], className)}>{children}</p>;
}

export function FilterBar({ className, children }: { className?: string; children: ReactNode }) {
  return <Card className={cn('mb-3 flex flex-wrap items-end gap-2 p-3', className)}>{children}</Card>;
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
    <div className="mt-3 flex items-center justify-between text-sm text-foreground-soft">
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
    <div className={cn('overflow-x-auto rounded-lg border border-border bg-surface', className)}>
      <table className={cn('w-full text-sm', minWidth)}>{children}</table>
    </div>
  );
}

export function TableHead({ children }: { children: ReactNode }) {
  return <thead className="bg-muted text-left">{children}</thead>;
}
