import type { Db } from '../db.js';

export const LOCKOUT_MAX_FAILURES = 5;
export const LOCKOUT_WINDOW_MS = 15 * 60 * 1000;
export const IP_RATE_LIMIT_MAX = 100;
export const IP_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
/** Попытки нужны для лок-аута 15 минут; остальное храним для разбора инцидентов. */
export const LOGIN_ATTEMPTS_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const PRUNE_INTERVAL_MS = 60 * 60 * 1000;

let lastPruneAt = 0;

export interface IpRateLimiter {
  checkAndHit(ip: string, now?: Date): Promise<boolean>;
}

/**
 * Окно по IP считается по `login_attempts`, а не по памяти процесса: рестарт и несколько
 * инстансов видят один счётчик. Каждый запрос входа пишет не больше одной попытки.
 */
export function createIpRateLimiter(
  db: Db,
  max = IP_RATE_LIMIT_MAX,
  windowMs = IP_RATE_LIMIT_WINDOW_MS,
): IpRateLimiter {
  return {
    async checkAndHit(ip, now = new Date()) {
      const recent = await db.loginAttempt.count({
        where: { ip, createdAt: { gt: new Date(now.getTime() - windowMs) } },
      });
      return recent < max;
    },
  };
}

export async function isLoginLocked(db: Db, login: string, now: Date = new Date()): Promise<boolean> {
  const failures = await db.loginAttempt.count({
    where: {
      login,
      success: false,
      createdAt: { gt: new Date(now.getTime() - LOCKOUT_WINDOW_MS) },
    },
  });
  return failures >= LOCKOUT_MAX_FAILURES;
}

export interface LoginAttemptInput {
  readonly login: string;
  readonly ip: string;
  readonly success: boolean;
}

export async function recordLoginAttempt(db: Db, input: LoginAttemptInput, now: Date = new Date()): Promise<void> {
  await db.loginAttempt.create({
    data: { login: input.login, ip: input.ip, success: input.success, createdAt: now },
  });
  await pruneLoginAttemptsIfDue(db, now);
}

/** Удаляет попытки старше ретеншна; вызывается после записи, но не чаще раза в час на процесс. */
export async function pruneLoginAttempts(db: Db, now: Date = new Date()): Promise<number> {
  const result = await db.loginAttempt.deleteMany({
    where: { createdAt: { lt: new Date(now.getTime() - LOGIN_ATTEMPTS_RETENTION_MS) } },
  });
  return result.count;
}

export async function pruneLoginAttemptsIfDue(db: Db, now: Date = new Date()): Promise<void> {
  if (now.getTime() - lastPruneAt < PRUNE_INTERVAL_MS) return;
  lastPruneAt = now.getTime();
  await pruneLoginAttempts(db, now);
}
