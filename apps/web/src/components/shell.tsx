'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { cn } from '@/lib/format';
import { adminNav } from '@/lib/menu';
import type { MeResponse } from '@/lib/types';

function UserMenu({ me }: { me: MeResponse }) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  const logout = useMutation({
    mutationFn: api.logout,
    onSuccess: () => {
      queryClient.setQueryData(['me'], null);
      queryClient.clear();
      router.replace('/login');
    },
    onError: () => toast.error('Не удалось выйти. Повторите попытку.'),
  });

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        className="rounded-md px-2 py-1 text-sm font-medium text-foreground-soft hover:bg-accent"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        {me.user.fullName} ▾
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-1 w-48 rounded-md border border-border bg-surface py-1 shadow-lg"
        >
          <Link
            href="/change-password"
            role="menuitem"
            className="block px-3 py-2 text-sm hover:bg-muted"
            onClick={() => setOpen(false)}
          >
            Сменить пароль
          </Link>
          <button
            type="button"
            role="menuitem"
            className="block w-full px-3 py-2 text-left text-sm text-danger-text hover:bg-danger-surface disabled:opacity-50"
            onClick={() => logout.mutate()}
            disabled={logout.isPending}
          >
            {logout.isPending ? 'Выходим…' : 'Выйти'}
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function Shell({ me, children }: { me: MeResponse; children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pathname = usePathname();
  const nav = adminNav(me.modules);

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 flex h-12 items-center justify-between border-b border-border bg-surface px-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Меню"
            className="rounded p-1.5 text-lg hover:bg-accent lg:hidden"
            onClick={() => setSidebarOpen((value) => !value)}
          >
            ☰
          </button>
          <Link href="/" className="text-sm font-semibold tracking-wide text-foreground">
            ERP
          </Link>
        </div>
        <UserMenu me={me} />
      </header>

      <div className="lg:flex">
        {sidebarOpen ? (
          <button
            aria-label="Закрыть меню"
            className="fixed inset-0 z-30 bg-primary/40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        ) : null}

        <aside
          className={cn(
            'fixed bottom-0 left-0 top-12 z-40 w-64 transform border-r border-border bg-surface transition-transform lg:static lg:z-auto lg:shrink-0 lg:translate-x-0',
            sidebarOpen ? 'translate-x-0' : '-translate-x-full',
          )}
        >
          <nav className="flex flex-col gap-1 p-3">
            {nav.length > 0 ? (
              <p className="px-2 pt-1 text-xs font-semibold uppercase text-faint">Администрирование</p>
            ) : null}
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  'rounded-md px-3 py-2 text-sm font-medium',
                  pathname === item.href || pathname.startsWith(`${item.href}/`)
                    ? 'bg-primary text-primary-foreground'
                    : 'text-foreground-soft hover:bg-accent',
                )}
              >
                {item.label}
              </Link>
            ))}
            {nav.length === 0 ? (
              <p className="px-3 py-4 text-sm text-muted-foreground">Нет доступных модулей.</p>
            ) : null}
          </nav>
        </aside>

        <div className="min-w-0 flex-1">
          <main className="p-4 lg:p-6">{children}</main>
        </div>
      </div>
    </div>
  );
}
