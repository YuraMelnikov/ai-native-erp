'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import type { MeResponse } from '@/lib/types';

// Пункты меню — ссылка и кнопка — выглядят одинаково.
const ITEM_CLASS =
  'flex h-10 w-full items-center gap-2 rounded-md px-3 text-left text-sm text-foreground-soft hover:bg-accent disabled:text-faint';

/**
 * Меню пользователя в шапке: кнопка с ФИО → «Сменить пароль», «Выйти». Открытие — состоянием React
 * и обработчиками на document, а не Popover API: он есть только с iOS/iPadOS 17. role="menu" не
 * ставим: он обязывает к навигации стрелками, а здесь обычные ссылка и кнопка, которые Tab проходит
 * по порядку.
 */
export function UserMenu({ me }: { me: MeResponse }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const router = useRouter();
  const queryClient = useQueryClient();

  const logout = useMutation({
    mutationFn: api.logout,
    onSuccess: () => {
      queryClient.setQueryData(['me'], null);
      queryClient.clear();
      router.replace('/login');
    },
    onError: () => toast.error('Не удалось выйти. Повторите попытку.'),
  });

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      // Esc уже обработан (например, закрыл панель меню) — не перехватываем его второй раз.
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      close();
      // Фокус возвращаем, только если он был в меню: иначе Esc уводил бы его из поля на странице.
      if (rootRef.current?.contains(document.activeElement)) buttonRef.current?.focus();
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) close();
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open]);

  return (
    // onBlur закрывает меню, когда фокус уходит по Tab: это управление фокусом, а не кликабельный div.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      ref={rootRef}
      className="relative"
      // Фокус ушёл из меню (Tab дальше) — закрываем: pointerdown клавиатуру не ловит.
      onBlur={(event) => {
        if (!rootRef.current?.contains(event.relatedTarget)) close();
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex h-10 items-center gap-1 rounded-md px-2 text-sm text-foreground-soft hover:bg-accent"
      >
        <span className="max-w-[9rem] truncate sm:max-w-[14rem]" data-testid="current-user">
          {me.user.fullName}
        </span>
        <svg viewBox="0 0 20 20" className="size-4 shrink-0" fill="currentColor" aria-hidden>
          <path d="M5.5 7.5 10 12l4.5-4.5z" />
        </svg>
      </button>
      {open ? (
        <div
          id={panelId}
          className="absolute right-0 top-full z-30 mt-1 flex w-48 flex-col rounded-md border border-border bg-surface p-1 shadow-lg"
        >
          <Link href="/change-password" onClick={close} className={ITEM_CLASS}>
            Сменить пароль
          </Link>
          <button type="button" className={ITEM_CLASS} onClick={() => logout.mutate()} disabled={logout.isPending}>
            {logout.isPending ? 'Выходим…' : 'Выйти'}
          </button>
        </div>
      ) : null}
    </div>
  );
}
