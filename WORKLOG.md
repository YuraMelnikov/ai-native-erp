# WORKLOG.md — журнал работы

Память проекта. Записи сверху, новое — выше старого.
Формат записи — см. `AGENTS.md` §7.

---

## 2026-12-12 — ТЗ: модуль «Администрирование» (фундамент)

- Проанализированы спеки ai-erp (admin-rbac, ui-permissions, ui-shell) + README. Составлено ТЗ первого модуля:
  вход, роли/права (RBAC), подразделения, аудит — фундамент, к которому подключаются следующие модули ERP.
- ТЗ утверждено владельцем (2026-12-12); план задач создан. Реализация — в новой сессии (свежий контекст).
- Файлы: `docs/specs/2026-12-12-admin-foundation-design.md`, `docs/specs/2026-12-12-admin-foundation-plan.md`.
- Не сделано: реализация (Фазы 1–5) — в следующем окне; коммит не сделан.

---

## 2026-12-12 — Скелет монорепо (pnpm)

- Создан скелет: pnpm-монорепо `apps/*` + `packages/*` — `@erp/shared` (zod-схемы, чистые функции),
  `@erp/api` (Fastify 5 + Prisma 7 + PostgreSQL, `/api/health`), `@erp/web` (Next 16 + Tailwind 4 + TanStack).
  Docker Compose (postgres, api, web, nginx), ESLint/Prettier/tsconfig.base, `.env.example`.
- Стек и версии взяты из ai-erp (эталон); бизнес-логика не перенесена. Linux-адаптация: без PowerShell-скриптов.
- Проверено: `pnpm install`, `pnpm check` (typecheck + lint + тесты: shared 2, api 1, web 2) и `pnpm build` — зелёные.
- Не сделано: e2e Playwright (скрипты ai-erp под Windows), миграции БД, `docker compose up`.
- Файлы: `package.json`, `pnpm-workspace.yaml`, `packages/*`, `apps/*`, `docker-compose*.yml`, `infra/nginx/*`.

---

## 2026-12-12 — Онбординг-гайд для человека

- Добавлен `README.md`: как ставить задачу, как общаться, команды DSH (`/plan`, `/goal`,
  `/compact`, `/feedback`), карта файлов, привычки, как поправить.
- Файлы: `README.md`, `AGENTS.md`.
- Не сделано: коммит (жду подтверждения).

---

## 2026-12-12 — Создан харнесс проекта (зелёное поле)

- Что сделано: заведён репозиторий с правилами под DSH — `AGENTS.md` (жёсткие правила, стек,
  процесс, плагины), `AGENTS.local.md` (локальный оверлей), `WORKLOG.md`, `.gitignore`;
  `git init` (без коммита).
- Стек зафиксирован: pnpm-монорепо `apps/*` + `packages/*`; API — Fastify 5 + Prisma + PostgreSQL + zod;
  web — Next.js + React + TanStack Query/Table + react-hook-form + zod + Tailwind + zustand;
  `packages/shared`; тесты `node:test`/vitest + Playwright; Docker Compose.
- Плагины DSH (профиль): включены Persistent terminals, Timeline, Session search, Ralph loops,
  Auto authorization review, Session auto-resume; `Change requests & worktrees` (forge) уже был включён.
  Сознательно нет LSP / context7 / MCP / хуков.
- Не сделано: коммит (жду подтверждения), код и `pnpm check` (кода ещё нет), проверка загрузки
  правил в новой сессии и отображения плагинов в UI.
