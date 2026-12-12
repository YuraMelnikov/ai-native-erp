# План: модуль «Администрирование» (фундамент)

- Дата: 2026-12-12
- ТЗ: [`2026-12-12-admin-foundation-design.md`](2026-12-12-admin-foundation-design.md) (утверждено 2026-12-12)
- Статус: к исполнению
- Как выполнять (в новом окне): «Выполни план `docs/specs/2026-12-12-admin-foundation-plan.md`, начиная с Фазы 1.
  Задачи — строго по порядку, следующая только после зелёной проверки текущей.»

## Правила выполнения

- Ветка `feat/admin-foundation` от `main`. Задачи строго по порядку.
- Логика в `packages/shared` и сервисах API — **TDD**: сначала падающий тест, потом код.
- Каждая задача заканчивается коммитом (сообщение указано по-русски). На задачах с ☆ — ещё запись в `WORKLOG.md`.
- Не прошло — остановиться, разобраться. Два подхода не сработали — остановиться и описать.
- Файлы ≤ ~300 строк; ESM-импорты с `.js`; zod-схемы `.strict()`; единый формат ошибок.
- Бизнес-логику из ai-erp не копируем — пишем заново по этому плану.

## Фаза 0 — каркас (готово)

Монорепо, `@erp/shared`, `@erp/api` (Fastify + Prisma), `@erp/web` (Next + Tailwind), Docker Compose,
ESLint/Prettier/tsconfig, `pnpm check`/`build` зелёные. Первая модель `User` (id, email, createdAt).

## Фаза 1 — логика в `packages/shared` (TDD)

### Задача 1 — реестр модулей и уровни
Файлы: `src/access/{modules.ts,levels.ts,effective-level.ts}` + тесты.
- `MODULES`, `ModuleKey`, `moduleKeySchema`; `ACCESS_LEVELS`, `accessLevelSchema`, `compareLevels`.
- `effectiveLevel(roles, moduleKey)` — максимум по активным ролям (неактивные и ключи вне реестра игнорируются);
  `hasAccess(levels, moduleKey, minLevel)`.
- Тесты: нет ролей → `none`; `view`+`edit` → `edit`; неактивная не влияет; ключ вне реестра игнорируется.
- Проверка: `pnpm --filter @erp/shared test` + typecheck. Коммит: «shared: реестр модулей, уровни, effectiveLevel».

### Задача 2 — дерево подразделений
Файлы: `src/departments/{visible.ts,tree.ts}` + тесты.
- `visibleDepartmentIds(tree, assignedIds, allDepartments)` → `Set<id> | null`;
  `wouldCreateCycle(tree, nodeId, newParentId)`; `buildTree(flat)`.
- Тесты: потомки любой глубины; несколько веток; архивные учитываются; цикл; `allDepartments` → `null`.
- Коммит: «shared: видимость по дереву подразделений, проверка цикла».

### Задача 3 — пароли, сессии, защита последнего админа
Файлы: `src/auth/{password-policy.ts,session-expiry.ts}`, `src/access/admin-guard.ts` + тесты.
- `passwordSchema` (≥10, заглавная, цифра, спецсимвол; все нарушения сразу);
  `sessionExpiresAt(now, remember)` (12 ч / 7 дней); `checkAdminGuard(state, change)`.
- Тесты: пароль без цифры и спецсимвола → 2 ошибки; 9/10 символов; сроки; каждый случай guard'а.
- Коммит: «shared: политика пароля, сроки сессий, защита последнего админа».

### Задача 4 — `checkUserChange`, `userActions`, `roleActions`
Файлы: `src/access/{permit.ts,user-change.ts,user-actions.ts,role-actions.ts}` + тесты.
- `Permit` (`allowed` + `reason`); тексты отказов из `user-change`/`admin-guard`;
  `isTargetStronger`; `userActions(actor, target|null)`; `roleActions(actorLevels, permissions)`.
- Тест эквивалентности: `userActions(...).X.allowed` ⇔ `checkUserChange(минимальное изменение)` пуст.
- Коммит: «shared: правила «кто над кем» и доступные действия».

### Задача 5 — строгие zod-схемы запросов
Файлы: `src/schemas/{auth.ts,users.ts,roles.ts,departments.ts}` + тесты.
- Все `.strict()`; логин → нижний регистр, trim; матрица прав — частичный `Record<ModuleKey, AccessLevel>`.
- Тесты: лишнее поле (`isAdmin`) → ошибка; нормализация логина; невалидный уровень.
- Коммит: «shared: строгие zod-схемы запросов администрирования».

## Фаза 2 — Prisma и auth в API

### Задача 6 — полная схема и миграция
Файлы: `apps/api/prisma/schema.prisma`, миграция, `src/db.ts`, `test/helpers/db.ts`.
- Модели из ТЗ §9 (`Department`, `Role`, `RolePermission`, `User`, `UserRole`, `UserDepartment`, `Session`,
  `LoginAttempt`, `AuditEvent`, enum `AccessLevel`); индексы (`Session.tokenHash/userId`,
  `LoginAttempt(login, createdAt)`, `AuditEvent(entity, entityId)`).
- Тестовый хелпер: миграции + очистка между тестами (URL из параметра, не из `.env`).
- Проверка: `prisma migrate dev` → миграция; `migrate deploy` на чистой БД. Коммит: «Prisma: схема администрирования, миграция».

### Задача 7 — хеширование паролей
Файлы: `apps/api/src/auth/password.ts` + тесты.
- argon2id (~64 МБ, 3 прохода, 1 поток); `hashPassword`, `verifyPassword`, `needsRehash`, `verifyDummy`,
  `generateTempPassword()` (проходит `passwordSchema`).
- Коммит: «API: хеширование argon2id, временные пароли».

### Задача 8 — сессии и CSRF
Файлы: `apps/api/src/auth/{sessions.ts,plugin.ts,csrf.ts}` + тесты.
- Токен 32 байта → cookie; в БД SHA-256; `createSession/resolveSession/revokeSession/revokeAllForUser`;
  cookie `httpOnly`+`Secure`+`SameSite=Lax`; `request.user`; CSRF: изменяющие методы без `X-Requested-With` → 403.
- Коммит: «API: серверные сессии, cookie, CSRF-заголовок».

### Задача 9 — маршруты `/auth/*`
Файлы: `src/routes/auth/{login.ts,logout.ts,me.ts,change-password.ts}`, `src/auth/lockout.ts` + тесты.
- login: блокировка 5/15 мин, rate limit по IP, одинаковый ответ + `verifyDummy`, новый токен, `needsRehash`,
  `lastLoginAt`; `mustChangePassword` gate; change-password: старый, политика, ≠ старый, отзыв остальных сессий.
- Коммит: «API: вход, выход, смена пароля, блокировка перебора».

### Задача 10 — `requireAccess`, `scopeWhere`, шаблонный тест
Файлы: `src/access/{require-access.ts,scope-where.ts}`, `src/audit.ts`, `test/templates/department-scope.test.ts`.
- 401/403 на маршруте; `scopeWhere(user)`; `audit()` в транзакции (без паролей/токенов);
  шаблонный тест: пользователь А не видит запись Б ни списком, ни по id (404).
- Коммит: «API: проверка прав, фильтр по подразделениям, шаблонный тест».

## Фаза 3 — API администрирования

Каждый маршрут: `requireAccess('admin', …)`, схема из shared, запись в аудит, все коды ошибок в тестах.

### Задача 11 — подразделения
`GET/POST/PATCH /admin/departments`, перенос (`wouldCreateCycle` → 409), архив (есть пользователи/потомки → 409),
уникальный `externalId` → 409. Коммит: «API: подразделения — дерево, перенос, архив».

### Задача 12 — роли и матрица
`GET/POST/PATCH /admin/roles`, `GET /admin/modules`; ключи вне реестра — с пометкой `unknown`;
`checkAdminGuard` → 409. Коммит: «API: роли и матрица прав».

### Задача 13 — пользователи и сессии
`GET /admin/users` (поиск, фильтры), `POST` (временный пароль один раз), `PATCH` (роли/подразделения/активность,
guard → 409, деактивация → `revokeAllForUser`), `POST …/reset-password`, `GET/DELETE …/sessions`.
В списке — поле `actions`. Коммит: «API: пользователи, сброс пароля, сессии, actions».

### Задача 14 — журнал
`GET /admin/audit` (`admin: full`), фильтры по сущности/автору/датам, пагинация. Коммит: «API: журнал аудита».

### Задача 15 — первый администратор
`apps/api/scripts/admin-bootstrap.ts`, скрипт `admin:bootstrap`: dry-run по умолчанию, `--apply` создаёт роль
«Администратор» (`admin: full`) + пользователя (`allDepartments`, `mustChangePassword`), пароль один раз;
админ уже есть — без изменений. Коммит: «API: первый администратор (dry-run по умолчанию)».

## Фаза 4 — Web

Каждый экран: ошибки сервера — по полям все сразу + общий `Alert`/`Banner`, тост — только успех/не-полевые;
состояния loading (`Spinner`) / empty (`EmptyState`) / error; права в UI (кнопка скрыта vs поле с причиной);
проверка в браузере.

### Задача 16 — вход, смена пароля, оболочка
`/login` (с «Запомнить»), `/change-password`; редирект по `mustChangePassword`; шапка 48px с ☰ и меню
пользователя; меню из `/auth/me` (модули `none` скрыты). Коммит: «Web: вход, смена пароля, оболочка».

### Задача 17 — подразделения
`/admin/departments`: дерево, добавить, переименовать, перенести, архивировать; 409 → текст.
Коммит: «Web: дерево подразделений».

### Задача 18 — роли
`/admin/roles`: список, форма, матрица модули × уровни; неизвестные ключи подсвечены.
Коммит: «Web: роли и матрица прав».

### Задача 19 — пользователи
`/admin/users`: таблица TanStack (поиск/фильтры), форма (react-hook-form + схемы shared), временный пароль
один раз с «Скопировать», сброс пароля, сессии и «Завершить все»; кнопки/поля — по `actions`.
Коммит: «Web: пользователи, сброс пароля, сессии, права в UI».

### Задача 20 — журнал
`/admin/audit`: таблица с фильтрами, «было/стало». Коммит: «Web: журнал аудита».

## Фаза 5 — сдача

### Задача 21 — e2e (Playwright)
Сценарий: bootstrap админа → вход → смена пароля → подразделение → роль → пользователь → вход новым
пользователем → смена пароля → скрытый модуль и 403 → админ завершает сессии → выкинут на `/login`.
Проверка на ширине планшета. Коммит: «e2e: сквозной сценарий администрирования».

### Задача 22 — финальная проверка
`pnpm check` зелёный; `pnpm audit --prod` (нет high/critical); заголовки helmet; в логах нет паролей/токенов;
скриншоты ключевых экранов (ПК + планшет); запись в `WORKLOG.md`. Коммит: «Модуль администрирования готов».

## После плана (отдельные задачи)

1. Настройка VPS: Docker, HTTPS (Let's Encrypt), деплой-скрипт, бэкап БД вне VPS.
2. 2FA для админов.
3. Следующий модуль ERP — через ТЗ → план.
