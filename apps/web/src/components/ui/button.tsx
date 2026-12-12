import type { ComponentProps } from 'react';
import { cn } from '@/lib/format';
import { Spinner } from './feedback';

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
