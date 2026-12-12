---
name: ui-ux
description: Use when writing or reviewing UI in apps/web — forms, dialogs, tables, navigation, permission matrices, error display — or when a task says "UI/UX", "дизайн", "верстка", "модалка". Loads the accessibility and design-token checklist the project must satisfy before a change is done.
---

# UI/UX и доступность — чек-лист

Применяй при написании и при ревью UI в `apps/web`. Полные правила — `AGENTS.md` §4.6;
это пошаговая проверка перед «готово».

## Модалки и панели

- [ ] Модалки и выезжающие панели — нативный `<dialog>` через `useModalDialog`/`useScrollLock`
      из `components/dialog.tsx`, а не самописный Esc/overlay.
- [ ] Клик по фону — через раздельные `pointerdown`/`pointerup` (не закрывать при выделении/скролле).
- [ ] `aria-labelledby`/`aria-label` у `<dialog>`.

## Ошибки форм

- [ ] Ошибки сервера — по полям, все сразу: `useServerErrors`/`splitApiIssues` из
      `lib/form-errors.ts`; общий текст — `Alert`. Нет дубля toast + inline.
- [ ] `criteriaMode: 'all'` в `useForm`, сообщения поля — `allMessages`.

## Состояния экрана

- [ ] В спеке экрана есть блок «Состояния и edge-cases»; реализация сверена с ним: `loading`
      (`Spinner`/скелетон), `error` (`Alert`/`Banner`), `empty` (`EmptyState`), `success` (тост).
- [ ] Тост — только подтверждение успеха и не-полевые ошибки; поле/`Alert` он не дублирует.

## Блокировка полей

- [ ] Причина, по которой поле/чекбокс недоступно, — текстом под блоком И через `aria-describedby`
      (`permitState`/`blockHints`/`hintId` из `lib/field-access.ts`).

## Единый источник правил

- [ ] Правило доступа/эскалации живёт в `packages/shared` и переиспользуется UI (не дублируется
      в компоненте). Пример — `isPermissionAssignable`.

## Стиль

- [ ] Цвета — только семантические токены (`bg-surface`, `text-foreground-soft`, `border-border`, …),
      не сырые `slate-*`.
- [ ] Таблицы — обёртка `Table`, шапка `TableHead`, отступы `px-4`, `whitespace-nowrap` в заголовках.
- [ ] Даты-фильтры — нативный `<input type="date">` + `dayStartIso`/`dayEndIso` (или осознанно
      `datetime-local`, с причиной).

## Прочее

- [ ] Интерактивные строки/списки — `data-testid` для e2e.
- [ ] `pnpm check` зелёный — включая a11y-линт (`eslint.a11y.js`, плагин `jsx-a11y`).
- [ ] Точечные `eslint-disable` для a11y — только с комментарием «почему» (пример: обработчики
      фона на нативном `<dialog>`).
