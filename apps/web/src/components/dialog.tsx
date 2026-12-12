'use client';

import { useEffect, useRef } from 'react';

/**
 * Синхронизирует нативный <dialog> с состоянием React: open → showModal(), иначе close().
 * showModal() даёт ловушку фокуса, Esc, затемнение и возврат фокуса на кнопку, открывшую окно, —
 * это поведение браузера, а не наш код.
 */
export function useModalDialog(open: boolean) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);
  return ref;
}

/**
 * showModal() не блокирует прокрутку документа: колесо и свайп над затемнением двигали страницу под
 * окном. Блокируем на <html>, а не на <body>: на iOS overflow body не всегда останавливает прокрутку.
 */
export function useScrollLock(open: boolean) {
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = previous;
    };
  }, [open]);
}
