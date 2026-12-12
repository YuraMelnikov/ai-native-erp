import type { ReactNode } from 'react';
import { cn } from '@/lib/format';
import { Button } from './button';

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
