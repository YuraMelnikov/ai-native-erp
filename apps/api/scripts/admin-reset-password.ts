import { loginValueSchema } from '@erp/shared';
import { resetPasswordByLogin, type ResetPasswordResult } from '../src/bootstrap.js';
import { loadConfig } from '../src/config.js';
import { createDb } from '../src/db.js';
import { loadRootEnv } from './load-env.js';

interface CliOptions {
  login: string;
  apply: boolean;
  help: boolean;
}

function parseArgs(argv: readonly string[]): CliOptions {
  let login: string | undefined;
  let apply = false;
  let help = false;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--help' || arg === '-h') {
      help = true;
    } else if (arg === '--') {
      continue;
    } else if (arg === '--apply') {
      apply = true;
    } else if (arg === '--login') {
      const value = argv[index + 1];
      if (!value) throw new Error(`Для ${arg} нужно значение`);
      login = value;
      index += 1;
    } else {
      throw new Error(`Неизвестный аргумент: ${arg}`);
    }
  }

  if (help) return { login: '', apply, help: true };

  if (!login) throw new Error('Укажите логин: --login <login>');
  const parsed = loginValueSchema.safeParse(login);
  if (!parsed.success) throw new Error(`Неверный логин: ${parsed.error.issues.map((issue) => issue.message).join('; ')}`);

  return { login: parsed.data, apply, help };
}

function describe(result: ResetPasswordResult): { lines: string[]; exitCode: number } {
  switch (result.status) {
    case 'user_not_found':
      return { lines: [`Пользователь «${result.login}» не найден.`], exitCode: 1 };
    case 'dry_run':
      return {
        lines: [
          'Режим проверки (dry-run): изменения не записаны.',
          `Пользователь «${result.login}» найден${result.isActive ? '' : ' (деактивирован)'}; активных сессий: ${result.sessionCount}.`,
          'Пароль будет заменён временным, все сессии будут завершены.',
          'Для записи повторите с --apply.',
        ],
        exitCode: 0,
      };
    case 'reset':
      return {
        lines: [
          `Пароль «${result.login}» сброшен${result.isActive ? '' : ' (пользователь деактивирован — вход запрещён)'}.`,
          `Временный пароль (показывается один раз): ${result.temporaryPassword}`,
          `Завершено сессий: ${result.revokedSessions}. При входе потребуется смена пароля.`,
        ],
        exitCode: 0,
      };
  }
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log('Использование: pnpm --filter @erp/api admin:reset-password -- --login <login> [--apply]');
    return;
  }

  loadRootEnv();
  const config = loadConfig();
  const db = createDb(config.DATABASE_URL);
  try {
    const result = await resetPasswordByLogin(db, { login: options.login, apply: options.apply });
    const output = describe(result);
    for (const line of output.lines) console.log(line);
    if (output.exitCode !== 0) process.exitCode = output.exitCode;
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
