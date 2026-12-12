#!/usr/bin/env bash
# Локальный запуск проекта для личного тестирования одной командой:
#   .env → зависимости → PostgreSQL (Docker при необходимости) → миграции →
#   первый админ → API (:3001) + web (:3000).
#
# Идемпотентно: повторный запуск ничего не ломает. Ctrl+C — остановить.
# Требования: pnpm; PostgreSQL либо Docker (для БД). Первый админ — логин `admin`.
set -euo pipefail

cd "$(dirname "$0")"

say()  { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }
warn() { printf '\033[1;33m[!] %s\033[0m\n' "$*" >&2; }
die()  { printf '\033[1;31m[x] %s\033[0m\n' "$*" >&2; exit 1; }

command -v pnpm >/dev/null 2>&1 || die "Нет pnpm. Установи pnpm и повтори."

# --- .env ---------------------------------------------------------------
if [ ! -f .env ]; then
  say ".env не найден — создаю из .env.example и генерирую пароль БД"
  password="$(openssl rand -hex 16 2>/dev/null || (head -c 64 /dev/urandom | tr -dc 'A-Za-z0-9' | head -c 32))"
  sed -e "s/^POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=${password}/" \
      -e "s|^DATABASE_URL=.*|DATABASE_URL=postgresql://erp:${password}@localhost:5432/erp|" \
      .env.example > .env
fi

# shellcheck disable=SC1091
set -a; . ./.env; set +a
DATABASE_URL="${DATABASE_URL:?DATABASE_URL не задан в .env}"

# host:port из DATABASE_URL (postgresql://user:pass@host:port/db)
hostport="${DATABASE_URL#*@}"; hostport="${hostport%%/*}"
db_host="${hostport%%:*}"; db_port="${hostport##*:}"
[ -n "$db_host" ] || db_host=127.0.0.1
[ -n "$db_port" ] || db_port=5432

db_up() { timeout 1 bash -c "</dev/tcp/${db_host}/${db_port}" >/dev/null 2>&1; }

# --- зависимости --------------------------------------------------------
if [ ! -d node_modules ]; then
  say "Ставлю зависимости (pnpm install)"
  pnpm install
fi

# --- база данных --------------------------------------------------------
if db_up; then
  say "PostgreSQL уже доступен на ${db_host}:${db_port}"
else
  command -v docker >/dev/null 2>&1 \
    || die "PostgreSQL не запущен и Docker не найден. Подними Postgres на ${db_host}:${db_port}."
  if ! docker info >/dev/null 2>&1; then
    say "Docker-демон не запущен — запускаю"
    sudo systemctl start docker || die "Не удалось запустить Docker. Выполни вручную: sudo systemctl start docker"
  fi
  docker compose version >/dev/null 2>&1 \
    || die "Нет плагина docker compose. Установи: sudo apt install docker-compose-v2"
  say "Поднимаю PostgreSQL в Docker"
  docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d postgres
  say "Жду готовности БД"
  for _ in $(seq 1 60); do db_up && break; sleep 1; done
  db_up || die "PostgreSQL не поднялся за 60 c. Смотри: docker compose logs postgres"
fi

# --- Prisma Client и миграции ------------------------------------------
say "Генерирую Prisma Client"
pnpm --filter @erp/api db:generate

say "Применяю миграции БД"
if ! pnpm --filter @erp/api db:deploy; then
  die "Миграции не применились. Если Postgres нативный — проверь, что созданы роль/база из .env (user=erp, db=erp)."
fi

# --- первый администратор (идемпотентно) --------------------------------
say "Проверяю администратора admin"
if ! bootstrap_out="$(pnpm --filter @erp/api admin:bootstrap -- --login admin --apply 2>&1)"; then
  printf '%s\n' "$bootstrap_out"
  warn "admin:bootstrap завершился с ошибкой (лог выше). Возможно, логин 'admin' уже занят."
else
  printf '%s\n' "$bootstrap_out"
  if [[ "$bootstrap_out" == *"уже существует"* ]]; then
    warn "Пароль admin создан при первом запуске и в БД не хранится (только хеш)."
    warn "Забыли — сбросьте на новый: pnpm --filter @erp/api admin:reset-password -- --login admin --apply"
  fi
fi

# --- запуск API + web ---------------------------------------------------
port_busy() { timeout 1 bash -c "</dev/tcp/127.0.0.1/$1" >/dev/null 2>&1; }
if port_busy 3000 || port_busy 3001; then
  die "Порты 3000/3001 заняты. Останови прежний dev-сервер и повтори."
fi

cleanup() {
  trap - EXIT INT TERM
  say "Останавливаю серверы"
  kill 0 2>/dev/null || true
}
trap cleanup EXIT INT TERM

say "Запускаю API (:3001) и web (:3000)"
pnpm --filter @erp/api dev > /tmp/erp-api.log 2>&1 &
API_PROXY_URL="http://localhost:3001" pnpm --filter @erp/web dev > /tmp/erp-web.log 2>&1 &

sleep 2
printf '\n\033[1;32mГотово.\033[0m\n'
printf '  Сайт:  http://localhost:3000\n'
printf '  API:   http://localhost:3001/api/health\n'
printf '  Логин: admin\n'
printf '  Пароль: временный из вывода admin:bootstrap выше; забыли — admin:reset-password\n'
printf '  Логи:  /tmp/erp-api.log, /tmp/erp-web.log\n'
printf '  Ctrl+C — остановить.\n\n'

wait
