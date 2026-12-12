import helmet from '@fastify/helmet';
import Fastify, { type FastifyInstance } from 'fastify';
import { csrfPlugin } from './auth/csrf.js';
import { authPlugin } from './auth/plugin.js';
import type { AppConfig } from './config.js';
import type { Db } from './db.js';
import { authRoutes } from './routes/auth/index.js';
import { healthRoutes } from './routes/health.js';

export interface BuildOptions {
  db: Db;
}

/** Собирает приложение без listen — тесты ходят в него через inject. */
export function buildApp(config: AppConfig, options: BuildOptions): FastifyInstance {
  const app = Fastify({
    logger: config.NODE_ENV === 'test' ? false : { level: config.LOG_LEVEL },
    // Доверяем только прокси из локальных/docker-сетей (nginx), а не всем адресам из X-Forwarded-For.
    trustProxy: 'loopback, linklocal, uniquelocal',
  });

  app.decorate('config', config);
  app.decorate('db', options.db);

  csrfPlugin(app);
  authPlugin(app, options.db);

  app.register(helmet);
  app.register(healthRoutes, { prefix: '/api' });
  app.register(authRoutes, { prefix: '/api/auth' });

  return app;
}
