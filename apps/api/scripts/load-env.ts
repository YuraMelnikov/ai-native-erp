import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * CLI-скрипты запускают и вручную, без `dev.sh`: если `DATABASE_URL` не задан,
 * подхватываем корневой `.env` (путь от файла, не от cwd).
 */
export function loadRootEnv(): void {
  if (process.env.DATABASE_URL) return;
  const envPath = fileURLToPath(new URL('../../../.env', import.meta.url));
  if (existsSync(envPath)) process.loadEnvFile(envPath);
}
