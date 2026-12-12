import type { Db } from '../db.js';

export const LOCKOUT_MAX_FAILURES = 5;
export const LOCKOUT_WINDOW_MS = 15 * 60 * 1000;
export const IP_RATE_LIMIT_MAX = 100;
export const IP_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

export interface IpRateLimiter {
  checkAndHit(ip: string, now?: Date): boolean;
  reset(): void;
}

/** In-memory окно по IP: на 50 пользователей его достаточно, рестарт сбрасывает счётчики. */
export function createIpRateLimiter(max = IP_RATE_LIMIT_MAX, windowMs = IP_RATE_LIMIT_WINDOW_MS): IpRateLimiter {
  const hits = new Map<string, number[]>();

  return {
    checkAndHit(ip, now = new Date()) {
      const cutoff = now.getTime() - windowMs;
      const recent = (hits.get(ip) ?? []).filter((time) => time > cutoff);
      if (recent.length >= max) {
        hits.set(ip, recent);
        return false;
      }
      recent.push(now.getTime());
      hits.set(ip, recent);

      // Карта не должна расти бесконечно при распределённой атаке.
      if (hits.size > 10_000) {
        for (const [key, times] of hits) {
          const kept = times.filter((time) => time > cutoff);
          if (kept.length === 0) hits.delete(key);
          else hits.set(key, kept);
        }
      }
      return true;
    },
    reset() {
      hits.clear();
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
}
