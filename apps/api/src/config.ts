import { z } from 'zod';

const envSchema = z.object({
  // Дефолт — production: забытая переменная не должна ослаблять защиту (подробные ошибки).
  NODE_ENV: z.enum(['development', 'test', 'production']).default('production'),
  API_HOST: z.string().min(1).default('0.0.0.0'),
  API_PORT: z.coerce.number().int().min(0).max(65535).default(3001),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
});

export type AppConfig = z.infer<typeof envSchema>;

export class ConfigError extends Error {
  override name = 'ConfigError';
}

/** Читает окружение; при ошибке перечисляет все неверные переменные сразу. */
export function loadConfig(env: Record<string, string | undefined> = process.env): AppConfig {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  ${i.path.join('.') || '(env)'}: ${i.message}`);
    throw new ConfigError(`Неверная конфигурация окружения:\n${lines.join('\n')}`);
  }
  return parsed.data;
}
