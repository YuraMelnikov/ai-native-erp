# Техническое ревью — техдолг проекта erp-native-ai

- Дата: 2026-12-12
- Ветка/коммит: `main` @ `d7cdbfa` (working tree чистый — ревьюился закоммиченный код)
- Объём: `packages/shared/src`, `apps/api/src`, `apps/api/test`, `apps/web/src`, `e2e`,
  `apps/api/prisma`, `apps/api/scripts`, корневые конфиги. Итого **141 файл** (все просмотрены).
- Метод: чтение всех файлов объёма + `pnpm check` (baseline) + чек-лист из задачи.
- Код не менялся; рефакторинга, новых зависимостей и коммитов нет.

---

## 1. Резюме и счётчики

| Severity | Кол-во |
|---|---|
| P0 (уязвимость / потеря данных / неверные деньги-права) | **0** |
| P1 (сломает развитие в ближайшие месяцы) | **2** |
| P2 (косметика и идеи) | **12** |

Код молодой и в целом дисциплинированный: авторизация стоит на каждом маршруте, схемы
`.strict()`, сессии в БД с SHA-256 и httpOnly-cookie, argon2id, аудит в той же транзакции,
`$queryRawUnsafe`/`dangerouslySetInnerHTML` запрещены линтером, TODO/`@ts-ignore`/`any` в исходниках нет.
Главная слабость — **процессная**: 64 из 91 API-теста (все проверки авторизации, guard'ов и маршрутов)
пропускаются в `pnpm check`, поэтому «зелёный» check не означает проверенную безопасность.

### Baseline `pnpm check` (exit 0)

- typecheck: `@erp/shared`, `@erp/api`, `@erp/web` — зелёные.
- lint (`eslint .`): чисто.
- тесты: shared **110 passed**, web **26 passed**, api **27 passed / 64 skipped** (13 файлов).
  Пропуски — всё, что требует `TEST_DATABASE_URL` (миграции + PostgreSQL).

---

## 2. Покрытие (Ledger: файл → вердикт)

Легенда: `✓` — чисто/приемлемо; `Fxx` — находка (см. §3). «DB-skip» — файл пропускается без
`TEST_DATABASE_URL` (см. F01).

### packages/shared/src (20)

| Файл | Вердикт |
|---|---|
| `index.ts` | ✓ (barrel) |
| `access/levels.ts` | ✓ |
| `access/modules.ts` | ✓ |
| `access/effective-level.ts` | ✓ |
| `access/admin-guard.ts` | ✓ (логика корректна; гонка — на стороне вызова, F02) |
| `access/permit.ts` | ✓ |
| `access/user-change.ts` | ✓ |
| `access/user-actions.ts` | ✓ |
| `access/role-actions.ts` | ✓ |
| `auth/password-policy.ts` | ✓ |
| `auth/session-expiry.ts` | ✓ |
| `departments/tree.ts` | ✓ (`buildTree` O(n²), на 50 узлов несущественно) |
| `departments/visible.ts` | ✓ |
| `money/cents.ts` | **F04** |
| `schemas/common.ts` | ✓ |
| `schemas/auth.ts` | ✓ |
| `schemas/users.ts` | ✓ |
| `schemas/roles.ts` | ✓ |
| `schemas/departments.ts` | ✓ |
| `schemas/audit.ts` | ✓ (фильтр `entity` — свободная строка, не сверяется с реестром; мелочь) |

### apps/api/src (35)

| Файл | Вердикт |
|---|---|
| `access/require-access.ts` | ✓ (401/403/`must_change_password`) |
| `access/scope-where.ts` | **F10** |
| `app.ts` | **F13** (проброс сырого message для 4xx) |
| `audit.ts` | ✓ (санитизация паролей/токенов) |
| `auth/csrf.ts` | ✓ (`X-Requested-With` + SameSite=Lax) |
| `auth/lockout.ts` | **F11** |
| `auth/password.ts` | ✓ (argon2id, dummy-verify, rehash) |
| `auth/plugin.ts` | **F03** |
| `auth/sessions.ts` | **F03**, **F08** |
| `bootstrap.ts` | **F07** (CLI-сброс без аудита) |
| `config.ts` | ✓ |
| `db.ts` | ✓ |
| `errors.ts` | ✓ |
| `fastify.d.ts` | ✓ |
| `routes/admin/audit.ts` | ✓ (`admin: full`) |
| `routes/admin/context.ts` | ✓ |
| `routes/admin/departments.ts` | ✓ |
| `routes/admin/index.ts` | ✓ |
| `routes/admin/roles.ts` | ✓ |
| `routes/admin/users.ts` | ✓ |
| `routes/auth/change-password.ts` | **F07** (самосмена без аудита) |
| `routes/auth/index.ts` | ✓ |
| `routes/auth/login.ts` | ✓ (одинаковый ответ + dummy) |
| `routes/auth/logout.ts` | ✓ |
| `routes/auth/me.ts` | ✓ |
| `routes/auth/present.ts` | ✓ |
| `routes/health.ts` | ✓ |
| `server.ts` | ✓ |
| `services/audit-log.ts` | ✓ |
| `services/departments.ts` | ✓ |
| `services/guard-state.ts` | **F02** |
| `services/roles.ts` | **F02**, **F05** |
| `services/user-errors.ts` | ✓ |
| `services/user-sessions.ts` | ✓ |
| `services/users.ts` | **F02**, **F05**, **F09** |

### apps/api/test (23)

Все тесты: не читают `.env` и не ходят в сеть — unit-тесты собирают приложение с фиктивным
`DATABASE_URL` без подключения, DB-тесты берут `TEST_DATABASE_URL` из окружения и требуют суффикс `_test`.

| Файл | Вердикт |
|---|---|
| `access/require-access.test.ts` | ✓ DB-skip |
| `access/scope-where.test.ts` | ✓ |
| `audit.test.ts` | ✓ DB-skip |
| `auth/cookie.test.ts` | ✓ |
| `auth/csrf.test.ts` | ✓ |
| `auth/lockout.test.ts` | ✓ |
| `auth/password.test.ts` | ✓ |
| `auth/plugin.test.ts` | ✓ DB-skip |
| `auth/sessions.test.ts` | ✓ DB-skip |
| `bootstrap.test.ts` | ✓ DB-skip |
| `health.test.ts` | ✓ |
| `helpers/auth.ts` | ✓ |
| `helpers/db.ts` | ✓ (URL из env, проверка `_test`) |
| `helpers/db.integration.test.ts` | ✓ DB-skip |
| `routes/admin-audit.test.ts` | ✓ DB-skip |
| `routes/admin-departments.test.ts` | ✓ DB-skip |
| `routes/admin-roles.test.ts` | ✓ DB-skip |
| `routes/admin-user-sessions.test.ts` | ✓ DB-skip |
| `routes/admin-users.test.ts` | ✓ DB-skip |
| `routes/auth-login.test.ts` | ✓ DB-skip |
| `routes/auth-session.test.ts` | ✓ DB-skip |
| `security-headers.test.ts` | ✓ |
| `templates/department-scope.test.ts` | ✓ DB-skip (шаблон для модулей) |

### apps/web/src (36)

| Файл | Вердикт |
|---|---|
| `app/layout.tsx` | ✓ |
| `app/globals.css` | ✓ (дизайн-токены) |
| `app/login/page.tsx` | ✓ |
| `app/change-password/page.tsx` | ✓ |
| `app/(app)/layout.tsx` | ✓ |
| `app/(app)/page.tsx` | ✓ |
| `app/(app)/admin/layout.tsx` | ✓ |
| `app/(app)/admin/page.tsx` | ✓ |
| `app/(app)/admin/users/page.tsx` | **F09** |
| `app/(app)/admin/roles/page.tsx` | ✓ |
| `app/(app)/admin/departments/page.tsx` | ✓ |
| `app/(app)/admin/audit/page.tsx` | ✓ |
| `components/dialog.tsx` | ✓ (нативный `<dialog>`) |
| `components/modal.tsx` | ✓ |
| `components/nav-drawer.tsx` | ✓ |
| `components/providers.tsx` | ✓ |
| `components/shell.tsx` | ✓ |
| `components/ui.tsx` | ✓ (273 строки — у лимита) |
| `components/user-menu.tsx` | ✓ |
| `components/admin/audit-row.tsx` | ✓ |
| `components/admin/department-forms.tsx` | **F09** |
| `components/admin/effective-access.tsx` | ✓ |
| `components/admin/permission-matrix.tsx` | ✓ (единый источник `isPermissionAssignable`) |
| `components/admin/role-form.tsx` | ✓ |
| `components/admin/user-dialogs.tsx` | ✓ |
| `components/admin/user-form.tsx` | **F09**, **F12** |
| `lib/access.ts` | ✓ |
| `lib/api.ts` | ✓ (шлёт `X-Requested-With`) |
| `lib/audit-view.ts` | ✓ |
| `lib/field-access.ts` | ✓ |
| `lib/format.ts` | ✓ |
| `lib/form-errors.ts` | ✓ |
| `lib/menu.ts` | ✓ |
| `lib/types.ts` | ✓ |
| `lib/use-me.ts` | ✓ |
| `lib/use-require-me.ts` | ✓ |

### e2e (4)

| Файл | Вердикт |
|---|---|
| `a11y.ts` | ✓ (axe, валит только critical) |
| `admin-foundation.spec.ts` | **F14** |
| `global-setup.ts` | ✓ |
| `prepare-db.ts` | ✓ |

### apps/api/prisma (3)

| Файл | Вердикт |
|---|---|
| `schema.prisma` | ✓ (индексы покрывают запросы) |
| `migrations/20261212112629_admin_foundation/migration.sql` | ✓ |
| `migrations/migration_lock.toml` | ✓ |

### apps/api/scripts (3)

| Файл | Вердикт |
|---|---|
| `admin-bootstrap.ts` | ✓ (dry-run по умолчанию) |
| `admin-reset-password.ts` | ✓ |
| `load-env.ts` | ✓ (читает корневой `.env` только если `DATABASE_URL` не задан — скрипт, не тест) |

### Корневые конфиги (17)

| Файл | Вердикт |
|---|---|
| `package.json` | **F01** (скрипт `check`) |
| `dev.sh` | ✓ |
| `docker-compose.yml` | ✓ (порт БД наружу не публикуется) |
| `docker-compose.dev.yml` | ✓ |
| `.dockerignore` | ✓ |
| `.editorconfig` | ✓ |
| `.env.example` | ✓ |
| `eslint.a11y.js` | ✓ |
| `eslint.base.js` | ✓ (линтером запрещены `$queryRawUnsafe`, `dangerouslySetInnerHTML`) |
| `eslint.config.js` | ✓ |
| `.gitignore` | ✓ (`.env` в ignore) |
| `.nvmrc` | ✓ |
| `playwright.config.ts` | ✓ (требует `E2E_DATABASE_URL`) |
| `pnpm-workspace.yaml` | ✓ (override `effect` с комментарием-причиной) |
| `.prettierignore` | ✓ |
| `.prettierrc` | ✓ |
| `tsconfig.base.json` | ✓ |

### Непросмотренные — явно, с причиной

- `pnpm-lock.yaml` — исключён задачей.
- `.env` — секреты; не открывался (и отсутствует в git).
- `node_modules/`, `.next/`, `**/generated/`, `dist/`, `test-results/`, `.scratch/` — артефакты, исключены задачей.
- `packages/shared/test/` (17 файлов) — **вне объёма** (объём = `packages/shared/src`); baseline: 110 тестов зелёные.
- `apps/web/test/` (7 файлов) — **вне объёма** (объём = `apps/web/src`); baseline: 26 тестов зелёные.
- Конфиги/инфра внутри пакетов (`apps/api/{prisma.config.ts, tsconfig*.json, vitest.config.ts, Dockerfile}`,
  `apps/web/{tsconfig.json, postcss.config.mjs, next-env.d.ts, vitest.config.ts, Dockerfile}`,
  `packages/shared/{tsconfig*.json, vitest.config.ts}`, `infra/nginx/default.conf`) — **вне заявленного объёма**;
  часть прочитана для контекста чек-листа безопасности: `apps/web/{security-headers.ts, next.config.ts}`
  (→ F06), `apps/api/prisma.config.ts` (не читает `.env`), nginx и Dockerfile (проверено: `X-Forwarded-For`
  перезаписывается, контейнеры `USER node`, не root).

---

## 3. Находки по severity

### P1

| ID | file:line | Что | Почему долг/риск | Направление фикса | Размер | Критерий приёмки |
|---|---|---|---|---|---|---|
| **F01** | `package.json:15`, `apps/api/test/**` (`describe.skipIf(!TEST_DATABASE_URL)`), напр. `routes/admin-users.test.ts:22` | Дефолтный `pnpm check` пропускает 64 из 91 API-тестов — все проверки `requireAccess`, `checkUserChange`, guard'ов и маршрутов. | «Зелёный» check = ложное чувство безопасности: регрессия в авторизации/правах пройдёт незамеченной. Это главный контур безопасности проекта. | Отдельный CI-шаг с PostgreSQL + `TEST_DATABASE_URL`; либо `pnpm check`/api-test падает громко, если DB-тесты есть, а URL не задан. | M | CI гоняет все 91 API-тест; в отчёте видно «91 passed», а не «27 passed / 64 skipped» без отдельной команды. |
| **F02** | `services/users.ts:259-271`, `services/roles.ts:174-190`, `services/guard-state.ts:5-28` | Guard «нельзя остаться без `admin: full`» проверяется на in-memory копии состояния и пишется в Read Committed-транзакции без блокировок. | Гонка (TOCTOU): два параллельных изменения админами оба проходят guard → 0 активных админов, система заперта. Инвариант «неверные права» из ТЗ §8 не держится под конкуренцией. | Проверять guard в `SERIALIZABLE`/`REPEATABLE READ` транзакции или брать `SELECT … FOR UPDATE` на затрагиваемую роль/пользователя. | M | Конкурентный тест: два параллельных «снять последнего админа» — только один проходит, второй 409. |

### P2

| ID | file:line | Что | Почему долг/риск | Направление фикса | Размер | Критерий приёмки |
|---|---|---|---|---|---|---|
| **F03** | `auth/plugin.ts:16-26`, `auth/sessions.ts:105-115` | `touchSession` продлевает `expiresAt` только в БД; cookie получает фиксированный `Expires` один раз при входе. | Заявленное «12 ч с продлением» (ТЗ §7) не работает: браузер дропает cookie ровно через 12 ч / 7 дней, активные пользователи вылетают на re-login. | При touch (или на ответе) обновлять cookie новым `Expires`. | S | Сессия живёт, пока активна, сверх исходных 12 ч; тест проверяет обновление cookie, а не только БД. |
| **F04** | `shared/src/money/cents.ts:4-13` | Деньги-хелперы принимают/возвращают float (`toCents(amount: number) → Math.round(amount*100)`, `fromCents → /100`); в коде не используются (только smoke-тест). | Прямое нарушение «деньги — целые копейки, не float» (§4.4). Когда появится первый денежный модуль, граница станет источником ошибок округления. | Переписать на целые копейки (парсинг строки → копейки, без float) либо удалить до первого использования. | S | API хелперов не содержит `number`-валюты; тест на `0.1+0.2` и на копейки без дрейфа. |
| **F05** | `services/users.ts:117-134`, `services/roles.ts:46-49` | Классификация `P2002` (какой именно уникальный индекс нарушен) — по `includes('login')`/`'externalId'` в тексте ошибки и `meta`; в ролях любой `P2002` → «имя занято». | Хрупко: меняется текст/структура драйвера → неверный код ошибки (409 с чужим смыслом) или ложный 500. | Матчить по `meta.target`/имени constraint, не по подстроке сообщения; для ролей различать `name` и другие индексы. | S | Тест на оба конфликта (login/externalId) и на конфликт не-имени у роли даёт корректные коды. |
| **F06** | `apps/web/security-headers.ts:15` (вне `apps/web/src`, прочитано для чек-листа) | CSP `script-src 'self' 'unsafe-inline'` (в dev ещё `'unsafe-eval'`). | `unsafe-inline` ослабляет XSS-защиту до «надеемся на React-экранирование»; CSP перестаёт быть вторым рубежом. Трейдофф задокументирован, но это осознанный долг. | При возможности — nonce/Strict CSP или хотя бы зафиксировать задачу и оставить как есть с явной меткой. | M | Решение о nonce зафиксировано; CSP без `unsafe-inline` в проде либо письменно принятый риск. |
| **F07** | `routes/auth/change-password.ts:31-35`, `bootstrap.ts:139-174` | Смена пароля самим пользователем и CLI-сброс (`resetPasswordByLogin`) не пишут аудит (CLI-ограничение отмечено в WORKLOG). | Пробел в журнале безопасности: часть смен паролей невидима для `admin: full`. | Добавить `change_password` в реестр действий и писать аудит в change-password; для CLI — отдельный актор/признак «system». | S | Каждая смена пароля (веб и CLI) имеет запись в журнале. |
| **F08** | `auth/sessions.ts:62-103` (строка 78) | `resolveSession` на **каждый** аутентифицированный запрос тянет всё дерево подразделений (`department.findMany`) + вложенные роли/права. | Два запроса к БД на каждый вызов; при росте подразделений — лишняя нагрузка и латентность. | Кешировать дерево/scope в пределах запроса-сессии, пересчитывать при изменении подразделений; либо вынести scope в отдельный недорогой запрос. | S | На горячем пути нет полного скана `departments`; нагрузка подтверждена профайлером/тестом. |
| **F09** | `components/admin/user-form.tsx` (366), `services/users.ts` (355), `app/(app)/admin/users/page.tsx` (435), `components/admin/department-forms.tsx` (329) | Файлы переросли ориентир «≤ ~300 строк» (AGENTS.md §3). | Рост монолитов: пользовательский сервис и форма уже смешивают валидацию/guard/аудит/UI. Дальше — труднее менять и ревьюить. | Разделить по ответственности (напр. `users.ts` → `users/{list,create,update,reset}.ts`; форму пользователя — на секции). | M | Каждый модуль ≤ ~300 строк без потери покрытия. |
| **F10** | `access/scope-where.ts:15-18` | Фильтр видимости по подразделениям — ручная конвенция («каждый модуль обязан звать его в каждом запросе»); сегодня используется только в тестах, т.к. data-модулей ещё нет. | Первый data-модуль легко забудет применить `scopeWhere` в каком-то запросе → IDOR/утечка между подразделениями. Безопасность держится на дисциплине. | Prisma client extension/обёртка на списках и по-id, либо lint-правило/чек-лист, принуждающее `scopeWhere`; минимум — копировать шаблонный тест в каждый модуль. | M | Новый data-модуль не может собрать запрос без scope (контракт принуждается, а не вспоминается). |
| **F11** | `auth/lockout.ts:13-42,61-65` | IP-лимитер — in-memory (сброс на рестарте, per-instance); `login_attempts` пишется без ретеншена и растёт бесконечно. | При горизонтальном масштабировании лимит не общий; таблица попыток растёт на интернет-проде без очистки. | Ретеншн `login_attempts` (фоновый/периодический), при масштабировании — общий счётчик (Redis/БД). | S | Задача на ретеншн есть; размер `login_attempts` стабилен. |
| **F12** | `components/admin/user-form.tsx:113-115` | В режиме создания права формы считаются от `userActions(actor, null)`, поэтому эскалация ролей (выдать пользователю роль выше своей) не блокируется в UI — только 403 от сервера. | UX: кнопка активна, сервер отклоняет; пользователь не понимает, что можно. Не дыра (сервер проверяет), но рассинхрон. | Пересчитывать `editRoles` по выбранным ролям (как делает панель «Итоговый доступ») или показать причину у блока ролей. | S | Нельзя выбрать роль выше своей — блок ролей показывает причину заранее. |
| **F13** | `app.ts:45-47` | Для не-AppError с кодом < 500 отдаётся `error.message` клиенту как `bad_request`. | Утечка внутренних текстов (парсеры, Fastify) и неединообразный формат ошибок. | Маппить известные статусы к стабильным кодам/сообщениям, не пробрасывать сырой message. | S | 4xx отдают `{code, message}` без внутренних деталей. |
| **F14** | `e2e/admin-foundation.spec.ts:30-127` | Один гигантский serial-тест на весь сценарий администрирования. | Падение в середине теряет весь остальной контекст; сложно отлаживать и распараллеливать. | Разбить на шаги с общим state (как уже сделано для admin/worker) с явными зависимостями. | M | Отдельные spec-кейсы с понятным местом падения. |

---

## 4. Сводка по категориям

- **Архитектура/границы.** Маршруты тонкие, логика в `packages/shared` + `services/`; дублирования
  правил нет (`isPermissionAssignable`, `userActions`, `checkUserChange` переиспользуются UI и API).
  Циклических зависимостей не найдено. Слабые места: разросшиеся файлы (F09) и ручная конвенция
  `scopeWhere` (F10).
- **Безопасность.** Authz на каждом маршруте ✓; CSRF ✓; сессии/сроки — есть дрейф скользящего срока
  (F03); аудит в транзакции с санитизацией ✓, но два пробела (F07); SQL параметризован ✓;
  XSS — `dangerouslySetInnerHTML` запрещён, CSP ослаблен `unsafe-inline` (F06); SSRF — внешних
  URL из пользовательских данных нет (SSRF-хелпер не нужен); секреты не логируются (redact) и не в
  аудите. Критичных дыр не найдено (P0 = 0).
- **Инварианты данных.** Деньги — хелперы с float, не используются (F04); `null ≠ 0` соблюдается
  (`lastLoginAt`, `archivedAt` — nullable, «нет данных» не кодируется нулём); валюты/брутто-нетто —
  не применимо (модулей денег нет). Индексы в Prisma покрывают запросы; N+1 по строкам нет
  (списки — `include`/батчинг), есть лишняя нагрузка на каждом запросе (F08).
- **Ошибки.** Единый `{code, message, issues?}`, «500 с пустым телом» нет. Проброс сырых 4xx-текстов (F13).
- **Тесты.** Не читают `.env`, не ходят в сеть (проверено); проверяют правила, а не дублируют
  реализацию (guard'ы, эскалация, видимость — на уровне поведения). Проблема — в прогоне (F01).
- **Размер/мёртвый код/дрейф.** `money/cents.ts` — мёртвый код (F04); файлы > 300 строк (F09);
  `dev.sh`/docker — в порядке; дрейф от AGENTS.md §4 минимален (F03 против §4.4 «сроки», F04 против
  §4.4 «деньги»). TODO/`@ts-ignore`/`any`/`console.log` в исходниках отсутствуют.

## 5. Что не проверено и почему

- e2e-сценарий не гонялся (нужны Docker/PostgreSQL и Playwright-браузеры — в среде недоступны);
  проверен только `playwright test --list`-эквивалент (базовая собираемость) и чтение кода спека.
- DB-тесты API (64) — пропущены средой (нет `TEST_DATABASE_URL`/PostgreSQL): ревьюился их код, а не прогон.
- `packages/shared/test` и `apps/web/test` — вне заявленного объёма (см. Ledger §2).
- Конфиги/инфра внутри пакетов и `infra/` — вне объёма; часть прочитана для контекста безопасности.

## 6. Предлагаемый порядок закрытия (топ-5, без реализации)

1. **F01** — подключить полный API-набор тестов (с PostgreSQL) к CI/гейту. Без этого все остальные
   проверки безопасности невидимы в дефолтном `pnpm check`.
2. **F02** — сделать guard последнего админа устойчивым к гонке (serializable/locks).
3. **F04** — убрать float из денежных хелперов (или удалить до первого денежного модуля) — дёшево,
   снимает грабли до того, как ими воспользуются.
4. **F03** — починить скользящий срок сессий (обновлять cookie вместе с БД).
5. **F05** — переписать классификацию `P2002` на надёжный матчинг по constraint.

Следующие по приоритету: F07 (аудит смены паролей), F06 (CSP), F10 (`scopeWhere`-контракт),
F08 (нагрузка на каждый запрос), F09 (разделение больших файлов), остальное — по мере.
