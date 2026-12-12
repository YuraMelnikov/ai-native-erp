'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type MouseEvent, type PointerEvent, useRef } from 'react';
import { cn } from '@/lib/format';
import { isActivePath, type NavItem } from '@/lib/menu';
import { useModalDialog, useScrollLock } from './dialog';

/**
 * Выезжающая слева панель меню на нативном <dialog>: ловушку фокуса, Esc, затемнение и возврат
 * фокуса на кнопку, открывшую панель, даёт браузер.
 */
export function NavDrawer({
  id,
  open,
  onClose,
  items,
}: {
  id: string;
  open: boolean;
  onClose: () => void;
  items: NavItem[];
}) {
  const ref = useModalDialog(open);
  useScrollLock(open);
  const pathname = usePathname();

  // Нажатие на затемнении приходит на сам <dialog>: содержимое занимает всю панель, так что target —
  // только фон. Нажатие и отпускание проверяются раздельно: иначе выделение текста или прокрутка
  // списка с отпусканием на фоне закрывали панель.
  const pressedOnBackdrop = useRef(false);
  const onPointerDown = (event: PointerEvent<HTMLDialogElement>) => {
    pressedOnBackdrop.current = event.target === event.currentTarget;
  };
  const onPointerUp = (event: PointerEvent<HTMLDialogElement>) => {
    if (event.target !== event.currentTarget) pressedOnBackdrop.current = false;
  };
  const onBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (pressedOnBackdrop.current && event.target === event.currentTarget) onClose();
    pressedOnBackdrop.current = false;
  };

  return (
    // Нативный <dialog> сам ловит фокус и Esc; onClick/pointer ниже — только клик по фону, клавиатурный эквивалент — Esc.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={ref}
      id={id}
      aria-label="Меню"
      onClose={onClose}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onClick={onBackdropClick}
      className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-[min(18rem,85vw)] max-w-none overflow-hidden bg-surface p-0 text-foreground shadow-xl backdrop:bg-primary/40"
    >
      <div className="flex h-full flex-col">
        <div className="flex h-12 shrink-0 items-center justify-end border-b border-border px-2">
          <button
            type="button"
            className="inline-flex size-10 items-center justify-center rounded-md text-foreground-soft hover:bg-accent"
            aria-label="Закрыть меню"
            onClick={onClose}
          >
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto overscroll-contain p-2" aria-label="Модули">
          {items.map((item) => {
            const active = isActivePath(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'block rounded-md px-3 py-2.5 text-sm',
                  active
                    ? 'bg-primary font-medium text-primary-foreground'
                    : 'text-foreground-soft hover:bg-accent',
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </dialog>
  );
}
