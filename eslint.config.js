import nextVitals from 'eslint-config-next/core-web-vitals';
import { baseConfig } from './eslint.base.js';
import { a11yRules } from './eslint.a11y.js';

const WEB_FILES = 'apps/web/**/*.{js,jsx,ts,tsx,mjs}';

// ESLint 9 берёт конфиг из текущей папки: правила Next для web подключаем и здесь (с областью apps/web),
// и в apps/web/eslint.config.js — для запуска из пакета. Next — первым, чтобы не перекрыть парсер tseslint.
export default [
  ...nextVitals.map((cfg) => ({
    ...cfg,
    files: cfg.files ? cfg.files.map((f) => `apps/web/${f}`) : [WEB_FILES],
  })),
  { files: [WEB_FILES], settings: { next: { rootDir: 'apps/web/' } } },
  ...baseConfig,
  { files: [WEB_FILES], rules: a11yRules },
];
