import { defineConfig } from 'prisma/config';

// .env не читаем: команды получают DATABASE_URL явно (окружение контейнера, тест-скрипт),
// чтобы тесты или миграция случайно не пошли в чужую БД.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
