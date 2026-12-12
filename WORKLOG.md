# WORKLOG.md — журнал работы

Память проекта. Записи сверху, новое — выше старого.
Формат записи — см. `AGENTS.md` §7.

---

## 2026-12-12 — Структура: чистка замечаний код-ревью

- `apps/api`: `routes/auth/present.ts` → `routes/auth/view.ts` — файл не регистрировал маршруты и
  путался с `services/users-view.ts`; имя приведено к конвенции `*-view`. Импорты в `me.ts`/`login.ts`
  обновлены.
- `apps/web`: хуки `use-me`/`use-logout`/`use-require-me` вынесены из `lib/` в `src/hooks/` — утилиты
  и хуки разделены; импорты обновлены во всех потребителях.
- `apps/web`: `components/ui.tsx` (290 строк, ~20 примитивов) разложен на
  `components/ui/{button,field,feedback,table,layout,badge}.tsx` + barrel `index.ts`; импорты
  `@/components/ui` у потребителей не менялись.
- `apps/web`: `security-headers.ts` перенесён в `src/lib/` (рядом с `proxy.ts`); обновлены
  `next.config.ts`, `src/proxy.ts`, `test/security-headers.test.ts`.
- `apps/web/lib/api.ts`: ручные payload-интерфейсы заменены на `z.infer` из `@erp/shared` — один
  источник правды для входных типов. `UserListQuery`/`AuditQuery` оставлены клиентскими: там иной
  формат (boolean/числа против строк URL), схема сервера к ним не подходит.
- Проверено: `pnpm check` (typecheck + lint + тесты) и `pnpm check:db` (104/104, skipped 0) зелёные;
  `pnpm --filter @erp/web build` собирается. Для гейта в Docker создана отдельная БД `erp_test`
  (рабочая `erp` не тронута).

## 2026-12-12 — Пустой модуль «Технолог»

- Добавлен отдельный пустой модуль ERP `technologist` («Технолог»): одна запись в реестре
  `packages/shared/src/access/modules.ts` — из него автоматически собрались zod-схема прав,
  матрица в форме роли, пункт меню и карточка на главной. Миграции БД не нужны (ключ модуля —
  строка в `RolePermission.moduleKey`).
- Страница-заглушка `apps/web/src/app/(app)/technologist/page.tsx` с охранником по образцу
  `admin/layout.tsx`: без права — «Нет доступа», иначе «Модуль в разработке».
- Обновлены тесты с точным перечнем модулей: `apps/web/test/access.test.ts`,
  `apps/api/test/routes/admin-roles.test.ts`.
- Не сделано: доменная логика технолога (рецептуры/спецификации/нормы), модели и API. При появлении
  данных с разрезом по подразделениям — обязательный `scopeWhere` + тест из шаблона
  `department-scope.test.ts` (контракт AGENTS.md).

## 2026-12-12 — Дизайн web: паритет с эталоном ai-erp

- Запрос владельца: «дизайн и цветовые решения как в `ai-erp/apps/web`». Визуальный паритет сделан
  через семантические токены (правило §4.6 не нарушено), а не копированием сырых `slate-*`.
- `globals.css`: `primary` → slate-900/700/400 (вместо indigo), `ring` → slate-900/20, `success` →
  emerald, добавлены `info-*` и `*-border` (danger/success). Остальные значения уже совпадали.
- `ui.tsx`: кнопки `h-10 px-4` (+ `size="sm"` для действий в таблицах), поля/селекты `h-10`,
  невалидное поле красится по `aria-invalid`, `Alert`/`Banner` с рамками, чипы `rounded px-1.5`,
  `EmptyState` на пунктире, `Card`/`Table` с `shadow-sm`, `FilterBar` — строка без карточки,
  `Spinner` — инлайновое кольцо, текст загрузки — новый `Loading` (как в эталоне).
- Оболочка: шапка `h-12 px-2 md:px-4` со svg-иконкой, `main px-4 py-6 md:px-6`, админка
  `max-w-6xl space-y-4`, модалка `rounded-lg` + `text-lg` без полос, тосты `bottom-right` с
  крестиком. Вход и смена пароля — центрированная колонка `max-w-sm` с `text-2xl` и `Card`.
- На смену пароля вернулись кнопки «Выйти» (при временном пароле) и «Отмена» — в эталоне они есть,
  и без них при обязательной смене нельзя было сменить пользователя.
- По ревью: `useLogout` вынесен в `lib/use-logout.ts` (меню и смена пароля не дублируют выход);
  `Alert` с `tone="info"` объявляется как `status`, а не `alert`; `aria-invalid` проставлен и в
  формах-модалках (поле красится красным до отправки); подсказка о длине пароля берётся из
  `PASSWORD_MIN_LENGTH`; «Отмена» на смене пароля ведёт на главную (`router.back()` при прямой
  ссылке ничего не делал); нативные чекбоксы/радио везде одинаковые (как в эталоне).
- Файлы: `apps/web/src/app/globals.css`, `apps/web/src/components/{ui,shell,user-menu,modal,providers}.tsx`,
  `apps/web/src/app/{login,change-password}/page.tsx`, `apps/web/src/app/(app)/{layout,page}.tsx`,
  `apps/web/src/app/(app)/admin/{layout,users,roles,departments,audit}/**`,
  `apps/web/src/components/admin/user-dialogs.tsx`, спека
  `docs/specs/2026-12-12-web-visual-parity-design.md`.
- Проверено: `pnpm check` exit 0; `pnpm check:db` — 104 passed, skipped 0; `pnpm build` — compiled;
  e2e — **7 passed** (axe без critical) на `erp_e2e`; скриншоты всех экранов и модалок
  ПК/планшета сверены с эталоном (`.scratch/design/out/`, в git не коммитятся).
- Не сделано: палитра эталона — «холодный» slate с почти чёрным CTA; если позже понадобится бренд,
  меняется только `--color-primary*`. Вкладки админки и подписи фильтров оставлены нашими — в
  спеке §5 объяснено, почему это не часть «вида».

## 2026-12-12 — T14: e2e разбит на кейсы

- Монолитный `admin-foundation.spec.ts` (один тест на весь сценарий) разбит на 7 последовательных
  кейсов с общими контекстами в `beforeAll`: вход/смена пароля, меню и раздел, подразделение, роль,
  пользователь с адаптивом, первый вход worker и отзыв его сессий. Падение теперь показывает
  конкретный шаг; a11y-сканы и скриншоты сохранены (F14).
- Файлы: `e2e/admin-foundation.spec.ts`, `WORKLOG.md`.
- Проверено: `playwright test --list` — 7 кейсов; e2e — **7 passed**; `pnpm check` exit 0;
  `pnpm check:db` — 104 passed, skipped 0.
- Не сделано: P2 закрыт полностью (T03–T14), P1 — T01/T02 ранее.

---

## 2026-12-12 — T13: 4xx без сырого `error.message`

- `app.ts`: известные 4xx Fastify/парсера маппятся в стабильные `{code, message}` — `invalid_body`
  (битый/пустой JSON), `payload_too_large`, `unsupported_media_type`, `unauthorized`/`forbidden`/
  `not_found`/`method_not_allowed`; прочие 4xx — `bad_request` с текстом «Некорректный запрос».
  Сырые тексты парсера и драйвера клиенту больше не уходят (F13).
- Тест `test/client-errors.test.ts`: битый JSON, 415, 413, кастомный 400 с «внутренним» текстом,
  404/500 единым форматом; ни один ответ не содержит внутренних деталей.
- Файлы: `apps/api/src/app.ts`, `apps/api/test/client-errors.test.ts`, `WORKLOG.md`.
- Проверено: `pnpm check` exit 0; `pnpm check:db` — 104 passed, skipped 0.
- Не сделано: T14.

---

## 2026-12-12 — T12: эскалация ролей в форме создания

- В форме создания пользователя роли, которые сделают его не ниже актора, теперь заблокированы:
  причина выводится под ролью и связана с чекбоксом через `aria-describedby`. Правило взято из
  `userActions`/`checkUserChange` (то же, что отдаёт сервер 403), а не продублировано (F12).
- Уже выбранную роль не блокируем — иначе её нельзя было бы снять; при смене набора блокировки
  пересчитываются.
- Файлы: `apps/web/src/lib/user-role-options.ts`,
  `apps/web/src/components/admin/{user-form.tsx,user-form-options.tsx}`,
  `apps/web/test/user-role-options.test.ts`, `WORKLOG.md`.
- Проверено: web 34 теста (включая edit-админ/полный админ/снятие выбранной роли); `pnpm check`
  exit 0; `pnpm check:db` — 99 passed, skipped 0.
- Не сделано: T13–T14.

---

## 2026-12-12 — T11: ретеншн `login_attempts` и общий IP-лимит

- IP-лимит больше не живёт в памяти процесса: окно считается по `login_attempts` (15 минут), так
  что рестарт и несколько инстансов видят один счётчик. Добавлены индексы `(ip, createdAt)`.
- Ретеншн: попытки старше 30 дней удаляются после записи, не чаще раза в час на процесс
  (`pruneLoginAttemptsIfDue`); добавлен индекс `createdAt`. Миграция
  `20261212131500_login_attempts_indexes` (F11).
- Файлы: `apps/api/src/auth/lockout.ts`, `apps/api/src/routes/auth/{index.ts,login.ts}`,
  `apps/api/prisma/schema.prisma`, `apps/api/prisma/migrations/20261212131500_login_attempts_indexes/migration.sql`,
  `apps/api/test/auth/lockout.test.ts`, `WORKLOG.md`.
- Проверено: `pnpm check` exit 0 (api 29 passed / 70 skipped); `pnpm check:db` — 99 passed,
  skipped 0 (лимит после «рестарта», скользящее окно, удаление старых попыток).
- Не сделано: T12–T14.

---

## 2026-12-12 — T10: разбиение файлов >300 строк

- API: из `services/users.ts` (349) выделен `services/users-view.ts` — `UserView`/`UserListResult`,
  `userInclude`, `userView`/`auditView`, `levelsOfRoles`/`accessUser`, `mapUniqueViolation`;
  `users.ts` оставил CRUD и re-export публичных имён (`levelsOfRoles` нужен `user-sessions`).
- Web: `user-form.tsx` (366) → `user-form.tsx` (284) + `user-form-options.tsx` (153) с полями
  ролей/подразделений и хинтами; `admin/users/page.tsx` (435) → `page.tsx` (240) +
  `user-columns.tsx` (135) + `user-filters.tsx` (113); `department-forms.tsx` (329) →
  `department-forms.tsx` (188, create/edit) + `department-actions.tsx` (133, перенос/архив) +
  `department-form-shared.tsx` (схема/ошибки). Поведение и тексты не менялись (F09).
- Файлы: `apps/api/src/services/{users.ts,users-view.ts}`,
  `apps/web/src/components/admin/{user-form.tsx,user-form-options.tsx,department-forms.tsx,department-actions.tsx,department-form-shared.tsx}`,
  `apps/web/src/app/(app)/admin/users/{page.tsx,user-columns.tsx,user-filters.tsx}`,
  `apps/web/src/app/(app)/admin/departments/page.tsx`, `WORKLOG.md`.
- Проверено: `pnpm check` exit 0; `pnpm check:db` — 98 passed, skipped 0; e2e — 1 passed
  (форма пользователя, фильтры и таблица работают после разбиения).
- Не сделано: T11–T14.

---

## 2026-12-12 — T09: `resolveSession` без полного скана подразделений

- Вместо `department.findMany()` всего дерева на каждый аутентифицированный запрос — рекурсивный
  CTE по поддереву назначенных подразделений (идёт по индексу `parentId`). Для `allDepartments`
  запрос в `departments` не выполняется вообще; `departmentScope` по-прежнему `null` (F08).
- Тесты в `test/auth/sessions.test.ts`: `spy` на `department.findMany` подтверждает, что
  `resolveSession` его не зовёт ни для обычного пользователя, ни для `allDepartments`; видимость
  назначенных и потомков сохранена (шаблонный тест видимости тоже зелёный).
- Файлы: `apps/api/src/auth/sessions.ts`, `apps/api/test/auth/sessions.test.ts`, `WORKLOG.md`.
- Проверено: `pnpm check` exit 0; `pnpm check:db` — 98 passed, skipped 0.
- Не сделано: T10–T14.

---

## 2026-12-12 — T08: контракт видимости `scopeWhere`

- Зафиксирован контракт для будущих data-модулей: `scopeWhere(user)` в каждом чтении (список,
  счётчик, карточка), карточка — `findFirst` + 404, не `findUnique` в обход scope; в тест модуля
  копируется `apps/api/test/templates/department-scope.test.ts` (F10).
- Выбрал минимум, разрешённый планом, а не Prisma-extension: data-модулей с `departmentId` пока
  нет, а автоматическая инъекция scope поменяла бы семантику админских списков (admin-модуль
  намеренно видит всех). Контракт продублирован в AGENTS §4.4, §5.5 (чек-лист ревью) и §11.
- Файлы: `apps/api/src/access/scope-where.ts`, `apps/api/test/templates/department-scope.test.ts`,
  `AGENTS.md`, `WORKLOG.md`.
- Проверено: `pnpm check` exit 0; `pnpm check:db` — 97 passed, skipped 0 (шаблонный тест видимости
  входит в набор).
- Не сделано: T09–T14. Первый реальный data-модуль обязан прийти вместе с тестом из шаблона.

---

## 2026-12-12 — T07: CSP без `script-src 'unsafe-inline'`

- CSP со скриптами переехала из статического `next.config` в `apps/web/src/proxy.ts`: на каждый
  запрос выдаётся nonce, Next подставляет его во все инлайн-скрипты. `script-src` теперь
  `'self' 'nonce-…' 'strict-dynamic'`, в dev добавляется только `'unsafe-eval'` для HMR (F06).
- `layout.tsx` получил `dynamic = 'force-dynamic'`: без этого App Router генерировал страницы
  статически, запекая инлайн-скрипты без nonce — браузер бы их заблокировал. Проверено сборкой:
  было `○ (Static)`, стало `ƒ (Dynamic)`.
- `securityHeaders()` больше не ставит CSP (ей нужен per-request nonce), остальные заголовки и HSTS
  сохранены.
- Файлы: `apps/web/security-headers.ts`, `apps/web/src/proxy.ts`, `apps/web/src/app/layout.tsx`,
  `apps/web/test/{security-headers.test.ts,proxy.test.ts}`, `WORKLOG.md`.
- Проверено: web 30 tests; `next build` зелёный; на `next start` CSP-нонс в заголовке совпадает с
  nonce инлайн-скриптов; e2e — 1 passed; `pnpm check` и `pnpm check:db` зелёные.
- Не сделано: T08–T14. `style-src 'unsafe-inline'` оставлен: стили Next/React, не скрипты.

---

## 2026-12-12 — T06: аудит смены пароля

- Веб-смена своего пароля пишется в журнал как `change_password` (актор — сам пользователь,
  в той же транзакции с обновлением хеша и отзывом других сессий) — F07.
- CLI-сброс (`resetPasswordByLogin --apply`) пишет `reset_password` с актором `system`: служебный
  неактивный пользователь создаётся лениво один раз, чтобы строка журнала не врала «сделал админ».
  Dry-run актора не создаёт.
- В реестр `AUDIT_ACTIONS` добавлено `change_password` с подписью «Смена пароля» (фильтр и UI).
- Файлы: `packages/shared/src/schemas/audit.ts`, `apps/api/src/routes/auth/change-password.ts`,
  `apps/api/src/bootstrap.ts`, `apps/api/test/{routes/auth-session.test.ts,bootstrap.test.ts}`,
  `WORKLOG.md`.
- Проверено: `pnpm check` exit 0; `pnpm check:db` — 97 passed, skipped 0.
- Не сделано: T07–T14. Служебный `system` виден в админском списке пользователей как неактивный.

---

## 2026-12-12 — T05: надёжная классификация P2002

- Общие `classifyUserUniqueConflict`/`classifyRoleUniqueConflict` (`services/unique-violation.ts`):
  матч по точному имени constraint (`users_login_key`, `users_externalId_key`, `roles_name_key`)
  или `meta.target`, без подстроки сообщения. Неизвестный уникальный индекс даёт 409 `conflict`,
  а не чужую причину — смена текста драйвера больше не путает login/externalId/role name (F05).
- Роли больше не считают любой P2002 «имя занято»; тест на `roles_slug_key` и `user_roles_pkey`
  даёт `conflict`.
- Файлы: `apps/api/src/services/{unique-violation.ts,users.ts,roles.ts}`,
  `apps/api/test/services/unique-violation.test.ts`, `WORKLOG.md`.
- Проверено: `pnpm check` exit 0; `pnpm check:db` — 97 passed, skipped 0.
- Не сделано: T06–T14.

---

## 2026-12-12 — T04: скользящий срок сессии

- `authPlugin` при touch (раз в 5 минут) теперь обновляет не только `sessions.expiresAt`, но и
  `Set-Cookie` с новым `Expires`: раньше cookie жила ровно исходные 12 ч / 7 дней и активный
  пользователь вылетал на повторный вход (F03).
- Тест `test/auth/plugin.test.ts`: после паузы новый срок одинаков в БД и в cookie (допуск на
  секундную точность `Expires`); свежая сессия лишний `Set-Cookie` не ставит.
- Файлы: `apps/api/src/auth/plugin.ts`, `apps/api/test/auth/plugin.test.ts`, `WORKLOG.md`.
- Проверено: `pnpm check` exit 0; `pnpm check:db` — 93 passed, skipped 0.
- Не сделано: T05–T14.

---

## 2026-12-12 — T03: деньги в целых копейках

- `money/cents.ts` переписан без float: `parseCents(string)` → целые копейки (BigInt, точка или
  запятая, до 2 знаков), `formatCents` → строка, `sumCents` проверяет `Number.isSafeInteger`.
  `toCents`/`fromCents` с `number`-валютой удалены — модуль ещё никем не использовался (F04).
- Тесты вынесены в `packages/shared/test/money/cents.test.ts`: 0.1 + 0.2 = 30 копеек без дрейфа,
  парсинг/формат, отказ на 3 знаках, мусоре, переполнении и нецелых копейках.
- Файлы: `packages/shared/src/money/cents.ts`, `packages/shared/test/money/cents.test.ts`,
  `packages/shared/test/smoke.test.ts`, `WORKLOG.md`.
- Ветка `fix/techdebt-t03-money-cents` поверх T02 (stacked), чтобы работал `check:db`.
- Проверено: `pnpm check` без БД — exit 0 (shared **114**, web 26, api 27 passed / 66 skipped);
  `pnpm check:db` — **93 passed, skipped 0**.
- Не сделано: P2-задачи T04–T14.

---

## 2026-12-12 — T02: гонка guard последнего админа

- `guardTransaction` (`services/guard-state.ts`): проверка и запись guard'а в транзакции
  `SERIALIZABLE`. Read Committed инвариант не держал: два параллельных «снять последнего админа»
  читали одно состояние и оба проходили. PostgreSQL обрывает одного (`P2034` или сырой
  `TransactionWriteConflict` от драйвера), повтор читает свежее состояние, и guard отдаёт 409
  `admin_guard`; после 3 попыток — 409 `conflict`.
- `updateUser` и `updateRole` переведены на `guardTransaction`; создание пользователя/роли не
  трогал — оно инвариант не нарушает.
- Тест `apps/api/test/routes/admin-guard-race.test.ts`: внешняя транзакция держит `FOR UPDATE` на
  целевых строках, оба HTTP-запроса гарантированно проходят guard и встают на UPDATE; после
  снятия блокировок ровно один 200, второй 409 `admin_guard`, в БД один активный админ / одна
  активная роль. На старом коде (`db.$transaction`) тест падает: `[200, 200]`.
- Ветка `fix/techdebt-t02-admin-guard-race` стоит поверх T01 (stacked), иначе на ветке от `main`
  нет `check:db` для доказательства «готово»; в `main` не мержил.
- Файлы: `apps/api/src/services/{guard-state.ts,users.ts,roles.ts}`, `apps/api/test/routes/admin-guard-race.test.ts`, `WORKLOG.md`.
- Проверено: `pnpm check` зелёный; `pnpm check:db` — **93 passed, skipped 0**; серия из 10 гонок
  дала ровно один 200 + один 409, без 500.
- Не сделано: P2-задачи (T03–T14) — отдельные ветки по плану.

---

## 2026-12-12 — T01: обязательный DB-гейт `check:db`

- Добавлен `check:db`: `apps/api/scripts/check-db.ts` требует `TEST_DATABASE_URL` с базой `*_test`,
  гоняет весь API-набор vitest и падает при `skipped > 0` (а также при 0 тестов). Причина: без БД
  64 из 91 API-теста (авторизация, guard'ы, маршруты) молча пропускались, и зелёный `pnpm check`
  не доказывал безопасность (F01).
- Скрипты: корневой `check:db` → `@erp/api check:db` (`tsx scripts/check-db.ts`). README §3 и
  AGENTS §3/§4.5/§5.4/§11: «готово» = `pnpm check` + `pnpm check:db`.
- Файлы: `package.json`, `apps/api/package.json`, `apps/api/scripts/check-db.ts`, `README.md`,
  `AGENTS.md`, `WORKLOG.md`. В git, не задеплоено.
- Проверено: `pnpm check` зелёный; `pnpm check:db` на `erp_test` — **91 passed, skipped 0** (21 файл);
  без `TEST_DATABASE_URL` и с базой `erp` — exit 1 и понятный текст.
- Не сделано: P2-задачи (T03–T14) — отдельные ветки по плану; в `pnpm check` DB-тесты по-прежнему
  пропускаются (гейт отдельный, чтобы дефолтный check работал без БД).

---

## 2026-12-12 — UI: indigo-акцент и предпросмотр «Итоговый доступ» в админке

- `globals.css`: `--color-primary` → indigo-600 (ховер −700, disabled −300). CTA, активная вкладка
  админки, чекбоксы/радио и затемнение модалок стали акцентными; фон/текст — slate. Белый на
  indigo-600 ≈ 6.3:1 (AA).
- Форма пользователя: панель `AccessLevelsPanel` «Итоговый доступ» справа (≥lg, sticky) считает
  `effectiveLevels` из выбранных ролей — то же правило, что на сервере. Добавлены подсказки под
  externalId, ролями и «Все подразделения».
- Форма роли: подсказки под «Роль активна» (выключенная роль не даёт прав) и под матрицей.
  Дублирующую панель не делал: у роли права видны в матрице, «эффективные» — свойство пользователя.
  Форма подразделения (edit): подсказка к externalId, как в create.
- Файлы: `apps/web/src/app/globals.css`,
  `apps/web/src/components/admin/{effective-access.tsx,user-form.tsx,role-form.tsx,department-forms.tsx}`,
  `eslint.base.js`, `WORKLOG.md`.
- Проверено: `pnpm check` зелёный (typecheck, lint, тесты). `'**/.scratch/**'` добавлен в ignore
  `eslint.base.js`: раньше `eslint .` спотыкался на скачанных браузерах Playwright в `.scratch`.
- Не сделано: сегмент «Документ/История» и глобальный поиск в шапке — отложены (нужны
  деталь-страницы и API+scope).

---

## 2026-12-12 — Спека: блок «Состояния и edge-cases»; единый формат ошибок в UI

- В `AGENTS.md` §5.2 — требование: в design-спеке на каждый экран блок «Состояния и edge-cases»
  (`loading / error / empty / success`, права, адаптив). Причина: LLM-генерация даёт «демо» и теряет
  реальные состояния и ограничения прав; перечень в спеке — проверяемый контракт до кода. Запись в §11.
- Починено расхождение про ошибки/тосты: design-спека и план говорили «тост + поля», а код `apps/web`
  фактически делает ошибки сервера по полям + `Alert`/`Banner`, а тост (sonner) — только успех и
  не-полевые ошибки. Доки приведены к фактическому контракту.
- `.dsh/skills/ui-ux/SKILL.md` — секция «Состояния экрана»: сверка реализации с перечнем из спеки;
  тост не дублирует поле/`Alert`.
- Файлы: `AGENTS.md`, `docs/specs/2026-12-12-admin-foundation-design.md`,
  `docs/specs/2026-12-12-admin-foundation-plan.md`, `.dsh/skills/ui-ux/SKILL.md`, `WORKLOG.md`.
- Проверено: изменены только markdown-документы; код не затронут, `pnpm check` (typecheck/lint/test)
  к ним неприменим.

---

## 2026-12-12 — e2e: a11y-скан (axe)

- `@axe-core/playwright@4.14.1` в корневые devDependencies, lockfile обновлён через `pnpm install`
  (store — `.pnpm-store`), `node_modules` синхронизирован.
- `e2e/a11y.ts` — `expectNoA11yViolations(page, label)`: axe с тегами wcag2a/2aa/21aa, валим только
  `critical` (структурные: у контрола нет имени и т.п.); остальное — в сообщении, без провала спека.
- `e2e/admin-foundation.spec.ts` — сканы на главной, списке пользователей и подразделениях (тот же
  серийный flow, без второй авторизации; `workers: 1`).
- Файлы: `package.json`, `pnpm-lock.yaml`, `e2e/a11y.ts`, `e2e/admin-foundation.spec.ts`, `WORKLOG.md`.
- Проверено: `pnpm check` зелёный; `playwright test --list` собирает спеку; **e2e прогнан** —
  `1 passed (17.2s)` на отдельной БД `erp_e2e` (миграции + bootstrap админа через `globalSetup`),
  axe-сканы home/users/departments без critical. Скриншоты — `test-results/screenshots/`.
- Браузеры — в `.scratch/pw-browsers` через `PLAYWRIGHT_BROWSERS_PATH`: `~/.cache` в среде read-only.

---

## 2026-12-12 — Процесс: как не терять UI/UX-доработки (стандарты + a11y-линт + скилл)

- Причина упущенных доработок: UI/UX/a11y-конвенции не были зафиксированы и не проверялись
  автоматически — в отличие от правил безопасности, закреплённых линтером.
- `AGENTS.md` §4.6 — стандарты UI/UX (нативный `<dialog>`, ошибки по полям, `aria-describedby`,
  единый источник правила, дизайн-токены, `data-testid`, таблицы). §5.5 — чек-лист в code-review.
  §11 — запись решения.
- `eslint.a11y.js` — a11y-правила `jsx-a11y` (полный recommended, кроме `no-autofocus`), подключены
  в `eslint.config.js` и `apps/web/eslint.config.js`. Плагин регистрирует `eslint-config-next`,
  поэтому отдельный пакет не добавляли (а `pnpm install` в песочнице недоступен — store read-only).
- `.dsh/skills/ui-ux/SKILL.md` — скилл-чеклист; грузится на UI-задачах (уже виден в каталоге скиллов).
- Файлы: `AGENTS.md`, `eslint.a11y.js`, `eslint.config.js`, `apps/web/eslint.config.js`,
  `apps/web/src/components/{modal,nav-drawer,user-menu}.tsx` (точечные a11y-disable с причиной),
  `.dsh/skills/ui-ux/SKILL.md`, `WORKLOG.md`.
- Проверено: `pnpm check` зелёный (shared 110, web 26, api 27), web-lint с a11y-правилами чистый.
- Не сделано: `@axe-core/playwright` (a11y-скан в e2e) — `pnpm install` недоступен в песочнице
  (store read-only), а e2e-стенд/браузеры не подняты. Оставил на потом.

---

## 2026-12-12 — UI/UX: перенос 6 улучшений из эталона ai-erp

Сравнили `ai-erp/apps/web` с нашим `apps/web` и перенесли то, что было
лучше в эталоне, не ломая уже готовые вещи (дизайн-токены, примитивы, фильтры).

- **Модалки и меню — нативный `<dialog>`.** `components/dialog.tsx`: `useModalDialog`
  (`showModal()`/`close()` синхронно с `open`) + `useScrollLock` (блокировка на `<html>`, а не
  `<body>`). `Modal` и `NavDrawer` (новый `components/nav-drawer.tsx`) переведены на `<dialog>`:
  focus-trap, Esc, затемнение и возврат фокуса даёт браузер. Клик по фону проверяет
  `pointerdown`/`pointerup` раздельно — выделение/скролл больше не закрывают окно.
- **UserMenu** вынесен в `components/user-menu.tsx`: убран `role="menu"` (стрелочной навигации нет —
  роль обязывала бы к ней), добавлены Esc c возвратом фокуса, закрытие по blur и `data-testid`.
  `Shell` сокращён, панель закрывается на смене маршрута.
- **Ошибки сервера — по полям, все сразу.** `lib/form-errors.ts`: `splitApiIssues`, `allMessages`,
  `useServerErrors`; `Alert` в `components/ui.tsx`. Формы пользователя, роли, подразделений и
  страницы login/change-password больше не дублируют toast+inline и показывают все причины.
- **Гранулярные подсказки прав.** `lib/field-access.ts` (`permitState`, `blockHints`, `hintId`) +
  `aria-describedby` в форме пользователя: причина блокировки у поля, а не только текстом ниже.
- **Матрица прав по модулям.** В `packages/shared` добавлен `isPermissionAssignable`
  (`access/role-actions.ts`), `checkRoleChange` переведён на него — одно правило эскалации на
  сервер и UI. `permission-matrix` использует его вместо глобального `allowedLevels`.
- **Журнал аудита — полевой diff.** `lib/audit-view.ts` (`changedFields` скрывает
  `createdAt/updatedAt`, `formatValue`, `actionTitle`) + `components/admin/audit-row.tsx`
  (раскрывающаяся строка «было/стало»); страница перешла с сырого JSON на список.
- **Полировка.** `deviceLabel` в `format.ts` (сессии «iPad · Safari»), `keepPreviousData` в
  users/audit, debounce поиска 300 мс, подтверждение перед сбросом пароля, системные
  `data-testid`, `lib/access.ts` (`levelsOf`) + `hasAccess` вместо повторов
  `adminLevel === 'edit' || 'full'`, `ACCESS_LEVEL_TITLES`/`moduleTitle`/`AUDIT_*` в `shared`.
- **Вид таблиц и datepicker — как в эталоне.** `TableHead` без uppercase/`text-xs`, отступы
  `px-4`, `whitespace-nowrap` в заголовках (users/roles/матрица прав); журнал — нативный
  `<input type="date">` вместо `datetime-local`, «по» включает последний день
  (`dayStartIso`/`dayEndIso` в `lib/audit-view.ts`).
- Файлы: `apps/web/src/components/{dialog,modal,nav-drawer,user-menu,shell}.tsx`,
  `components/admin/{user-form,role-form,permission-matrix,department-forms,audit-row,user-dialogs}.tsx`,
  `apps/web/src/lib/{form-errors,field-access,audit-view,access,format,api}.ts`,
  `apps/web/src/app/**`, `packages/shared/src/{access,levels,modules,role-actions,schemas/audit}`,
  тесты web/shared, `e2e/admin-foundation.spec.ts`, `WORKLOG.md`.
- Проверено: `pnpm check` (shared 110, web 26, api 27 — всё зелёное), `pnpm --filter @erp/web build`
  (10 маршрутов). e2e не гонялся: браузеры Playwright/стенд в среде не подняты.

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

## 2026-12-12 — Навигация как в эталоне: вкладки админки + дашборд-главная

- Навигация переведена на двухуровневую схему (по образцу `ai-erp`): бургер показывает только
  модули, а подразделы администрирования — вкладками внутри раздела. Прошлый вариант с хабом
  `/admin` (карточки) заменён.
- `apps/web/src/app/(app)/admin/layout.tsx` — вкладки Пользователи/Роли/Подразделения/Журнал по
  правам `adminNav()` + заглушка «Нет доступа» для `admin: none` (вместо 403-ошибок API).
- `apps/web/src/app/(app)/admin/page.tsx` — снова `redirect('/admin/users')`.
- `apps/web/src/app/(app)/page.tsx` — главная: приветствие и карточки модулей; старый
  `apps/web/src/app/page.tsx` удалён (иначе конфликт маршрута `/`).
- `apps/web/src/lib/menu.ts` — `moduleNav()` (модуль → первая страница из реестра), `HOME_ITEM`,
  `isActivePath()`; `hasAdminAccess` убран.
- `packages/shared/src/access/modules.ts` — в `MODULES` добавлен `href` (первая страница модуля),
  из него строятся меню и главная.
- `apps/web/src/components/shell.tsx` — пункты меню из модулей, активный по `isActivePath`.
- Файлы: `apps/web/src/app/(app)/page.tsx`, `apps/web/src/app/(app)/admin/{layout,page}.tsx`,
  `apps/web/src/components/shell.tsx`, `apps/web/src/lib/menu.ts`, `apps/web/test/menu.test.ts`,
  `packages/shared/src/access/modules.ts`, `e2e/admin-foundation.spec.ts`, `WORKLOG.md`.
- Проверено: `pnpm check` (typecheck/lint/тесты: shared 104, web 8, api 27), `pnpm --filter @erp/web build`
  (маршруты `/`, `/admin/*` собираются). e2e не гонялся: браузеры Playwright в среде не установлены.
- Не сделано: UI-скриншоты/e2e — нет браузеров.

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
