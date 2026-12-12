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
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 flex h-12 items-center justify-between border-b border-border bg-surface px-3">
        <button
          type="button"
          aria-label="Меню"
          aria-expanded={navOpen}
          aria-controls={drawerId}
          className="inline-flex size-10 items-center justify-center rounded-md text-lg text-foreground-soft hover:bg-accent"
          onClick={() => setNavOpen(true)}
        >
          ☰
        </button>
        {/* key: переход на другую страницу закрывает меню пользователя — новый экземпляр. */}
        <UserMenu key={pathname} me={me} />
      </header>

      <NavDrawer id={drawerId} open={navOpen} onClose={() => setNavOpen(false)} items={items} />

      <main className="p-4 lg:p-6">{children}</main>
    </div>
  );
}
