import helmet from '@fastify/helmet';
import Fastify, { type FastifyError, type FastifyInstance } from 'fastify';
import { csrfPlugin } from './auth/csrf.js';
import { authPlugin } from './auth/plugin.js';
import type { AppConfig } from './config.js';
import type { Db } from './db.js';
import { AppError, sendError } from './errors.js';
import { adminRoutes } from './routes/admin/index.js';
import { authRoutes } from './routes/auth/index.js';
import { healthRoutes } from './routes/health.js';

export interface BuildOptions {
  db: Db;
}

interface ClientErrorBody {
  readonly status: number;
  readonly code: string;
  readonly message: string;
}

/**
 * Известные 4xx Fastify/парсера — стабильные код и текст. Сырой `error.message` (позиция
 * JSON-парсера, детали драйвера) клиенту не отдаём: это утечка внутренних подробностей (F13).
 */
function clientError(error: FastifyError): ClientErrorBody {
  switch (error.code) {
    case 'FST_ERR_CTP_INVALID_JSON_BODY':
    case 'FST_ERR_CTP_EMPTY_JSON_BODY':
      return { status: 400, code: 'invalid_body', message: 'Тело запроса не является корректным JSON' };
    case 'FST_ERR_CTP_BODY_TOO_LARGE':
      return { status: 413, code: 'payload_too_large', message: 'Тело запроса слишком большое' };
    case 'FST_ERR_CTP_INVALID_MEDIA_TYPE':
      return { status: 415, code: 'unsupported_media_type', message: 'Поддерживается только application/json' };
    default:
      break;
  }

  switch (error.statusCode) {
    case 401:
      return { status: 401, code: 'unauthorized', message: 'Требуется вход' };
    case 403:
      return { status: 403, code: 'forbidden', message: 'Недостаточно прав' };
    case 404:
      return { status: 404, code: 'not_found', message: 'Не найдено' };
    case 405:
      return { status: 405, code: 'method_not_allowed', message: 'Метод не поддерживается' };
    default:
      return { status: error.statusCode ?? 400, code: 'bad_request', message: 'Некорректный запрос' };
  }
}

/** Собирает приложение без listen — тесты ходят в него через inject. */
export function buildApp(config: AppConfig, options: BuildOptions): FastifyInstance {
  const app = Fastify({
    logger:
      config.NODE_ENV === 'test'
        ? false
        : {
            level: config.LOG_LEVEL,
            // Секреты не должны попадать в логи даже при включённом логировании запросов.
            redact: {
              paths: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
              censor: '[redacted]',
            },
          },
    // Доверяем только прокси из локальных/docker-сетей (nginx), а не всем адресам из X-Forwarded-For.
    trustProxy: 'loopback, linklocal, uniquelocal',
  });

  app.decorate('config', config);
  app.decorate('db', options.db);

  csrfPlugin(app);
  authPlugin(app, options.db);

  app.setNotFoundHandler(async (_request, reply) => sendError(reply, 404, 'not_found', 'Маршрут не найден'));
  app.setErrorHandler(async (error: FastifyError, request, reply) => {
    if (error instanceof AppError) {
      return sendError(reply, error.statusCode, error.code, error.message, error.issues);
    }
    if (error.statusCode !== undefined && error.statusCode < 500) {
      const client = clientError(error);
      return sendError(reply, client.status, client.code, client.message);
    }
    request.log.error({ err: error }, 'unhandled error');
    return sendError(reply, 500, 'internal', 'Внутренняя ошибка сервера');
  });

  app.register(helmet, {
    frameguard: { action: 'deny' },
    contentSecurityPolicy: { directives: { frameAncestors: ["'none'"] } },
    hsts: config.NODE_ENV === 'production' ? { maxAge: 31_536_000, includeSubDomains: true } : false,
  });
  app.register(healthRoutes, { prefix: '/api' });
  app.register(authRoutes, { prefix: '/api/auth' });
  app.register(adminRoutes, { prefix: '/api/admin' });

  return app;
}
