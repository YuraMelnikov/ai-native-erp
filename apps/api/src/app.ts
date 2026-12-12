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
      return sendError(reply, error.statusCode, 'bad_request', error.message);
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
