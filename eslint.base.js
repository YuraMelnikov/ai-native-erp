import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Базовый конфиг для всего репо. Запреты из AGENTS.md §4.4 — линтером, а не памятью.
const securityRules = {
  'no-restricted-properties': [
    'error',
    { property: '$queryRawUnsafe', message: 'Только $queryRaw с шаблонной строкой (SQL-инъекции).' },
    { property: '$executeRawUnsafe', message: 'Только $executeRaw с шаблонной строкой (SQL-инъекции).' },
  ],
  'no-restricted-syntax': [
    'error',
    {
      selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
      message: 'dangerouslySetInnerHTML запрещён (XSS).',
    },
  ],
};

export const baseConfig = tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/.next/**',
      '**/coverage/**',
      '**/playwright-report/**',
      '**/test-results/**',
      '**/generated/**',
      '**/next-env.d.ts',
      // Локальный scratchpad (Playwright-браузеры, логи) — не код проекта.
      '**/.scratch/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.node },
    },
    rules: {
      ...securityRules,
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
);
