import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    // Тесты берут @erp/shared из исходников — не нужно пересобирать пакет перед каждым прогоном.
    alias: { '@erp/shared': fileURLToPath(new URL('../../packages/shared/src/index.ts', import.meta.url)) },
  },
  test: {
    include: ['test/**/*.test.ts'],
    // Тесты с БД делят одну тестовую базу — файлы не должны идти параллельно.
    fileParallelism: false,
  },
});
