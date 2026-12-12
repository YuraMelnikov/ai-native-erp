import { loginValueSchema } from '@erp/shared';
import { bootstrapAdmin, type BootstrapResult } from '../src/bootstrap.js';
import { loadConfig } from '../src/config.js';
import { createDb } from '../src/db.js';
import { loadRootEnv } from './load-env.js';

interface CliOptions {
  login: string;
  fullName?: string;
  apply: boolean;
  help: boolean;
}

function parseArgs(argv: readonly string[]): CliOptions {
  let login: string | undefined;
  let fullName: string | undefined;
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
    } else if (arg === '--login' || arg === '--full-name') {
      const value = argv[index + 1];
      if (!value) throw new Error(`Для ${arg} нужно значение`);
      if (arg === '--login') login = value;
      else fullName = value;
      index += 1;
    } else {
      throw new Error(`Неизвестный аргумент: ${arg}`);
    }
  }

  if (help) return { login: '', apply, help: true };

  if (!login) throw new Error('Укажите логин: --login <login>');
  const parsed = loginValueSchema.safeParse(login);
  if (!parsed.success) throw new Error(`Неверный логин: ${parsed.error.issues.map((issue) => issue.message).join('; ')}`);

  return { login: parsed.data, ...(fullName ? { fullName } : {}), apply, help };
}

function describe(result: BootstrapResult): { lines: string[]; exitCode: number } {
  switch (result.status) {
    case 'already_admin':
      return {
        lines: [`Администратор уже существует (${result.adminCount}). Изменений нет.`],
        exitCode: 0,
      };
    case 'login_taken':
      return { lines: [`Логин «${result.login}» уже занят. Изменений нет.`], exitCode: 1 };
    case 'dry_run':
      return {
        lines: [
          'Режим проверки (dry-run): изменения не записаны.',
          `Роль «Администратор»: ${result.roleAction === 'create' ? 'будет создана' : result.roleAction === 'update' ? 'будет дополнена admin: full' : 'будет использована'}.`,
          `Пользователь «${result.login}»: будет создан с allDepartments и mustChangePassword.`,
          'Для записи повторите с --apply.',
        ],
        exitCode: 0,
      };
    case 'created':
      return {
        lines: [
          `Создан администратор «${result.login}».`,
          `Временный пароль (показывается один раз): ${result.temporaryPassword}`,
          'При первом входе потребуется смена пароля.',
        ],
        exitCode: 0,
      };
  }
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log('Использование: pnpm --filter @erp/api admin:bootstrap -- --login <login> [--full-name <ФИО>] [--apply]');
    return;
  }

  loadRootEnv();
  const config = loadConfig();
  const db = createDb(config.DATABASE_URL);
  try {
    const result = await bootstrapAdmin(db, {
      login: options.login,
      ...(options.fullName ? { fullName: options.fullName } : {}),
      apply: options.apply,
    });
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
