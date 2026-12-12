'use client';

import { type MouseEvent, type PointerEvent, type ReactNode, useId, useRef } from 'react';
import { cn } from '@/lib/format';
import { useModalDialog, useScrollLock } from './dialog';

/**
 * Модальное окно на нативном <dialog>: фокус, Esc и затемнение — от браузера. Нажатие на фон
 * закрывает окно; нажатие и отпускание проверяются раздельно, иначе выделение текста или прокрутка
 * списка с отпусканием на фоне закрывали окно.
 */
export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  wide,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const ref = useModalDialog(open);
  useScrollLock(open);
  const titleId = useId();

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
      aria-labelledby={titleId}
      onClose={onClose}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onClick={onBackdropClick}
      className={cn(
        'm-auto w-[min(100%-2rem,32rem)] overflow-hidden rounded-xl bg-surface p-0 text-foreground shadow-xl',
        'backdrop:bg-primary/40',
        wide && 'sm:w-[min(100%-2rem,48rem)]',
      )}
    >
      <div className="flex max-h-[92vh] flex-col">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <h2 id={titleId} className="text-base font-semibold">
            {title}
          </h2>
          <button
            type="button"
            aria-label="Закрыть"
            className="rounded p-1 text-muted-foreground hover:bg-accent"
            onClick={onClose}
          >
            ✕
          </button>
        </div>
        <div className="overflow-y-auto px-4 py-4">{children}</div>
        {footer ? <div className="flex justify-end gap-2 border-t border-border px-4 py-3">{footer}</div> : null}
      </div>
    </dialog>
  );
}
