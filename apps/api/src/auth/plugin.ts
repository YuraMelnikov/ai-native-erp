import type { FastifyInstance, FastifyReply } from 'fastify';
import type { AppConfig } from '../config.js';
import type { Db } from '../db.js';
import {
  SESSION_COOKIE,
  SESSION_TOUCH_INTERVAL_MS,
  resolveSession,
  touchSession,
  type SessionUser,
} from './sessions.js';

export function secureCookies(config: AppConfig): boolean {
  return config.NODE_ENV === 'production';
}

export function serializeSessionCookie(token: string, expiresAt: Date, secure: boolean): string {
  const parts = [
    `${SESSION_COOKIE}=${token}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Expires=${expiresAt.toUTCString()}`,
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function serializeClearedSessionCookie(secure: boolean): string {
  const parts = [`${SESSION_COOKIE}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function setSessionCookie(reply: FastifyReply, token: string, expiresAt: Date, config: AppConfig): void {
  reply.header('Set-Cookie', serializeSessionCookie(token, expiresAt, secureCookies(config)));
}

export function clearSessionCookie(reply: FastifyReply, config: AppConfig): void {
  reply.header('Set-Cookie', serializeClearedSessionCookie(secureCookies(config)));
}

export function readSessionToken(cookieHeader: string | undefined): string | null {
  if (!cookieHeader) return null;

  for (const part of cookieHeader.split(';')) {
    const separator = part.indexOf('=');
    if (separator === -1) continue;
    if (part.slice(0, separator).trim() !== SESSION_COOKIE) continue;
    const value = part.slice(separator + 1).trim();
    return value.length > 0 ? value : null;
  }

  return null;
}

/** Резолвит сессию из cookie и продлевает её; не требует входа — это делают маршруты. */
export function authPlugin(app: FastifyInstance, db: Db): void {
  app.decorateRequest('user', null);
  app.decorateRequest('sessionToken', null);

  app.addHook('onRequest', async (request, reply) => {
    const token = readSessionToken(request.headers.cookie);
    if (!token) return;

    request.sessionToken = token;
    const user = await resolveSession(db, token);
    if (!user) return;

    const now = new Date();
    let effectiveUser: SessionUser = user;
    if (now.getTime() - user.lastSeenAt.getTime() >= SESSION_TOUCH_INTERVAL_MS) {
      const expiresAt = await touchSession(db, user.sessionId, user.remember, now);
      effectiveUser = { ...user, expiresAt, lastSeenAt: now };
      // Cookie с фиксированным Expires живёт отдельно от БД: без его обновления браузер
      // выбрасывает активного пользователя ровно через исходные 12 ч / 7 дней.
      reply.header('Set-Cookie', serializeSessionCookie(token, expiresAt, secureCookies(app.config)));
    }
    request.user = effectiveUser;
  });
}
