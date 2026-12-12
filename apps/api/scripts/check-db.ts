import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Гейт «готово»: API-набор тестов обязан пройти на отдельной базе *_test без пропусков.
 * Дефолтный `pnpm test` без TEST_DATABASE_URL молча пропускает все DB-тесты, поэтому
 * «зелёный check» сам по себе не доказывает авторизацию и guard'ы. Здесь пропуск — провал.
 */

const API_ROOT = fileURLToPath(new URL('..', import.meta.url));
const VITEST_BIN = fileURLToPath(new URL('../node_modules/.bin/vitest', import.meta.url));

interface VitestReport {
  numTotalTests: number;
  numPassedTests: number;
  numFailedTests: number;
  numPendingTests: number;
  numTodoTests: number;
}

function requireTestDatabaseUrl(): string {
  const raw = process.env.TEST_DATABASE_URL?.trim();
  if (!raw) {
    throw new Error(
      'Задайте TEST_DATABASE_URL — строку подключения к отдельной тестовой БД с именем *_test ' +
        '(например, postgresql://erp:pass@localhost:5432/erp_test).',
    );
  }

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('TEST_DATABASE_URL не является корректным URL подключения к PostgreSQL.');
  }
  if (url.protocol !== 'postgresql:' && url.protocol !== 'postgres:') {
    throw new Error(`TEST_DATABASE_URL должен начинаться с postgresql://, получено: ${url.protocol}//`);
  }

  const database = decodeURIComponent(url.pathname.replace(/^\/+/, ''));
  if (!database.endsWith('_test')) {
    throw new Error(`Тестовая БД должна называться *_test, получено: ${database || '(пусто)'}`);
  }
  return raw;
}

function runVitest(reportPath: string): number {
  try {
    execFileSync(
      VITEST_BIN,
      ['run', '--reporter=default', '--reporter=json', `--outputFile.json=${reportPath}`],
      { cwd: API_ROOT, env: process.env, stdio: 'inherit' },
    );
    return 0;
  } catch (error) {
    const status = (error as { status?: unknown }).status;
    return typeof status === 'number' ? status : 1;
  }
}

function readReport(reportPath: string, status: number): VitestReport {
  try {
    return JSON.parse(readFileSync(reportPath, 'utf8')) as VitestReport;
  } catch {
    throw new Error(`vitest завершился с кодом ${status}, но не оставил JSON-отчёт. Смотрите вывод выше.`);
  }
}

function main(): void {
  requireTestDatabaseUrl();
  const tempDir = mkdtempSync(join(tmpdir(), 'erp-check-db-'));
  const reportPath = join(tempDir, 'vitest.json');

  try {
    const status = runVitest(reportPath);
    const report = readReport(reportPath, status);
    const skipped = report.numPendingTests + report.numTodoTests;

    console.log(
      `\nDB-гейт: тестов ${report.numTotalTests}, passed ${report.numPassedTests}, ` +
        `failed ${report.numFailedTests}, skipped ${skipped}.`,
    );

    if (report.numTotalTests === 0) throw new Error('DB-гейт провален: vitest не нашёл ни одного теста.');
    if (report.numFailedTests > 0) {
      throw new Error(`DB-гейт провален: упало тестов — ${report.numFailedTests}.`);
    }
    if (skipped > 0) {
      throw new Error(
        `DB-гейт провален: пропущено тестов — ${skipped} (skipped = 0 обязателен). ` +
          'Проверьте, что TEST_DATABASE_URL доступен и миграции применились.',
      );
    }
    if (status !== 0) throw new Error(`DB-гейт провален: vitest завершился с кодом ${status}.`);

    console.log('DB-гейт пройден: все API-тесты выполнены, пропусков нет.');
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
}

try {
  main();
} catch (error) {
  console.error(`\n[x] ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
