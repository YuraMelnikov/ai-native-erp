import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/format';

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

export function Checkbox({ className, ...props }: ComponentProps<'input'>) {
  return <input type="checkbox" className={cn('size-4 rounded border-input', className)} {...props} />;
}
