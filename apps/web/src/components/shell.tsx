'use client';

import { usePathname } from 'next/navigation';
import { type ReactNode, useId, useState } from 'react';
import { HOME_ITEM, moduleNav } from '@/lib/menu';
import type { MeResponse } from '@/lib/types';
import { NavDrawer } from './nav-drawer';
import { UserMenu } from './user-menu';

/** Оболочка: шапка с ☰ (панель модулей по правам) и меню пользователя. */
export function Shell({ me, children }: { me: MeResponse; children: ReactNode }) {
  const pathname = usePathname();
  const [navOpen, setNavOpen] = useState(false);
  const drawerId = useId();

  // Переход на другую страницу (в том числе «Назад» браузера) закрывает панель. Сброс при рендере,
  // а не в эффекте: React не рисует кадр с открытой панелью над новой страницей.
  const [shownPath, setShownPath] = useState(pathname);
  if (shownPath !== pathname) {
    setShownPath(pathname);
    setNavOpen(false);
  }

  const items = [HOME_ITEM, ...moduleNav(me.modules)];

  return (
    <div className="flex min-h-screen flex-col">
      {/* h-12 на самом header: с border-box граница входит в 48px. */}
      <header className="sticky top-0 z-20 flex h-12 items-center justify-between gap-3 border-b border-border bg-surface px-2 md:px-4">
        <button
          type="button"
          aria-label="Меню"
          aria-expanded={navOpen}
          aria-controls={drawerId}
          className="inline-flex size-10 items-center justify-center rounded-md text-foreground-soft hover:bg-accent"
          onClick={() => setNavOpen(true)}
        >
          <svg
            viewBox="0 0 24 24"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden
          >
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        {/* key: переход на другую страницу закрывает меню пользователя — новый экземпляр. */}
        <UserMenu key={pathname} me={me} />
      </header>

      <NavDrawer id={drawerId} open={navOpen} onClose={() => setNavOpen(false)} items={items} />

      <main className="flex-1 px-4 py-6 md:px-6">{children}</main>
    </div>
  );
}
