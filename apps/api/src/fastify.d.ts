import type { AppConfig } from './config.js';
import type { Db } from './db.js';
import type { SessionUser } from './auth/sessions.js';

declare module 'fastify' {
  interface FastifyInstance {
    config: AppConfig;
    db: Db;
  }

  interface FastifyRequest {
    user: SessionUser | null;
    sessionToken: string | null;
  }
}
