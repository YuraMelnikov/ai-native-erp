# WORKLOG.md — журнал работы

Память проекта. Записи сверху, новое — выше старого.
Формат записи — см. `AGENTS.md` §7.

---

## 2026-12-12 — Сброс пароля admin, если временный потерян

- `dev.sh` печатает временный пароль первого админа один раз; при повторном запуске админ уже
  есть, а пароль не восстановить — в БД только argon2-хеш. Добавлен CLI
  `admin:reset-password`: по умолчанию dry-run (пользователь, число сессий), с `--apply` выдаёт
  новый временный пароль, ставит `mustChangePassword` и отзывает все сессии. Логика —
  `resetPasswordByLogin` рядом с `bootstrapAdmin`.
- `dev.sh` перехватывает вывод `admin:bootstrap` и при «Администратор уже существует»
  подсказывает команду сброса; итоговые строки больше не обещают «пароль напечатан выше».
- Оба admin-скрипта сами читают корневой `.env`, если `DATABASE_URL` не задан: раньше
  напечатанная команда сброса без `dev.sh` падала с «DATABASE_URL не задан».
- Файлы: `apps/api/src/bootstrap.ts`, `apps/api/scripts/admin-reset-password.ts`,
  `apps/api/scripts/load-env.ts`, `apps/api/scripts/admin-bootstrap.ts`,
  `apps/api/package.json`, `apps/api/test/bootstrap.test.ts`, `dev.sh`.
- Проверено: `pnpm check`; тесты с `TEST_DATABASE_URL` — 91 passed (2 новых на сброс);
  реальный сброс admin на dev-БД и вход через `POST /api/auth/login` — 200,
  `mustChangePassword: true`.
- Не сделано: CLI-сброс не пишет аудит `reset_password` — у CLI нет актора (веб-сброс из
  админки аудит пишет).

---

## 2026-12-12 — Меню: «Администрирование» одним пунктом, разделы на своей странице

- Из бургер-меню убран раскрывающийся аккордеон «Администрирование» с подпунктами. Теперь в
  бургере одна ссылка «Администрирование» → `/admin`, а разделы (Пользователи / Роли /
  Подразделения / Журнал) выбираются на самой странице `/admin`.
- `admin/page.tsx` перестал редиректить на `/admin/users` и стал страницей-хабом: список
  разделов из `adminNav()` карточками-ссылками.
- В `menu.ts` добавлен хелпер `hasAdminAccess()` — правило «показывать ли администрирование»
  теперь в одном месте; оболочка `shell.tsx` использует его вместо раскрытия.
- Файлы: `apps/web/src/lib/menu.ts`, `apps/web/src/components/shell.tsx`,
  `apps/web/src/app/(app)/admin/page.tsx`, `apps/web/test/menu.test.ts`,
  `e2e/admin-foundation.spec.ts`. В git не закоммичено (ждёт решения).
- Проверено: `pnpm --filter @erp/web typecheck`, `lint`, `test` (7 passed). e2e не гонялся
  (нужна подготовка БД через global-setup); добавлен шаг «бургер → Администрирование → хаб».
- Не сделано: корневой редирект `/` по-прежнему ведёт на `/admin/users` (минимальный объём;
  при желании сменить на `/admin`).

---

## 2026-12-12 — `dev.sh`: запуск для личного тестирования одной командой

- Добавлен `dev.sh`: создаёт `.env` (генерирует пароль БД, если файла нет) → `pnpm install`
  при отсутствии `node_modules` → PostgreSQL (Docker, если порт закрыт, а демон выключен —
  пытается `sudo systemctl start docker`) → `prisma generate`/`deploy` →
  `admin:bootstrap --login admin` (идемпотентно) → запуск API (:3001) и web (:3000) с
  `API_PROXY_URL`.
- Ctrl+C останавливает оба сервера; порты проверяются заранее, логи — `/tmp/erp-{api,web}.log`.
- Файлы: `dev.sh`. В git не закоммичено (ждёт решения).
- Проверено: `bash -n`; генерация `.env` (пароль совпадает в `POSTGRES_PASSWORD` и `DATABASE_URL`);
  детект портов; разбор `DATABASE_URL`. Полный прогон не выполнен: в этой среде не запущены
  Docker-демон и PostgreSQL.

---

## 2026-12-12 — Единый стиль web: дизайн-токены и общие примитивы

- В `apps/web/src/app/globals.css` добавлен блок `@theme` с семантическими токенами:
  поверхности (`background/surface/muted/accent`), текст (`foreground/foreground-soft/
  muted-foreground/faint`), границы и фокус (`border/input/input-focus/ring`), `primary`,
  `danger`, `success`, `warning`. Значения — точная oklch-палитра Tailwind v4 (slate/red/
  green/amber), поэтому внешний вид не изменился; бренд и состояния теперь в одном месте.
- `ui.tsx` переведён на токены и пополнен общими примитивами: `Card`, `Banner`, `FilterBar`,
  `FilterField`, `Pagination`, `Table`, `TableHead`, `Checkbox`. Повторявшиеся вручную блоки
  (обёртки таблиц, панели фильтров, баннеры ошибок/предупреждений, пагинация, чекбоксы)
  сведены в одно место.
- `shell`, `modal`, страницы `login/change-password/users/roles/departments/audit` и admin-формы
  переведены на примитивы; сырых `slate/red/amber/green/white` классов в `apps/web/src` не осталось.
- Файлы: `apps/web/src/**`, `WORKLOG.md`. В git не закоммичено (ждёт решения).
- Проверено: `pnpm check` (typecheck, lint, web 6/6, api 27 passed), `next build`, prod-сервер
  отдаёт `/login`, `/change-password`, `/admin/users`, `/` с кодом 200 и токен-классами.
  Скриншот не снят: браузера в среде нет (Playwright-браузеры не установлены).
- Не сделано: смена бренд-акцента — оставлен нейтральный `slate-900`, чтобы не менять вид;
  при желании меняется один токен `--color-primary`.

---

## 2026-12-12 — Модуль «Администрирование»: фундамент готов

- Собраны Фазы 1–5: RBAC-реестр модулей и уровни, дерево подразделений и `scopeWhere`, argon2id,
  серверные сессии в БД + CSRF, блокировка перебора, `requireAccess`, аудит в транзакции,
  шаблонный тест видимости (чужое → 404).
- API: `/auth/*`, `/admin/{users,roles,departments,modules,audit}`, `admin:bootstrap` (dry-run по умолчанию);
  временные пароли, actions по правам, guard последнего администратора.
- Web: вход, обязательная смена пароля, оболочка 48px с меню из `/auth/me`; экраны пользователей
  (TanStack Table), ролей (матрица модули × уровни), подразделений (дерево), журнала. Действия
  скрываются/блокируются по `actions`, ошибки сервера показываются текстом.
- Проверено: `pnpm check`, `pnpm build`, 89 API-тестов с PostgreSQL (миграции + очистка),
  `pnpm audit --prod` — уязвимостей нет; e2e Playwright 8 с (bootstrap → вход → смена пароля →
  подразделение → роль → пользователь → скрытый модуль/403 → отзыв сессий → `/login`).
  Скриншоты ПК/планшета: `test-results/screenshots/` (не коммитятся).
- Безопасность: helmet `X-Frame-Options: DENY` и `frame-ancestors 'none'`, HSTS в production,
  редактирование логов (cookie/authorization), IP-лимит входа 100/15 мин (офис за одним NAT).
- Файлы: `packages/shared/src/{access,auth,departments,schemas}`, `apps/api/src/{auth,access,services,routes}`,
  `apps/api/prisma`, `apps/api/scripts/admin-bootstrap.ts`, `apps/web/src`, `e2e/`, `playwright.config.ts`.
- Не сделано: 2FA, синхронизация с 1С, сброс пароля по почте — отдельные задачи плана.
  Docker-демон в среде разработки был недоступен; миграции и e2e проверены на временном PostgreSQL 19
  (не в git), на стенде — `docker compose`.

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
