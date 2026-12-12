import { describe, expect, it } from 'vitest';
import {
  IP_RATE_LIMIT_MAX,
  LOCKOUT_MAX_FAILURES,
  createIpRateLimiter,
} from '../../src/auth/lockout.js';

describe('rate limit по IP', () => {
  it('пропускает до лимита и блокирует дальше', () => {
    const limiter = createIpRateLimiter(2, 1000);
    const start = new Date('2026-12-12T12:00:00.000Z');

    expect(limiter.checkAndHit('1.1.1.1', start)).toBe(true);
    expect(limiter.checkAndHit('1.1.1.1', new Date(start.getTime() + 1))).toBe(true);
    expect(limiter.checkAndHit('1.1.1.1', new Date(start.getTime() + 2))).toBe(false);
    expect(limiter.checkAndHit('2.2.2.2', new Date(start.getTime() + 3))).toBe(true);
  });

  it('сбрасывает счётчик по окну', () => {
    const limiter = createIpRateLimiter(1, 1000);
    const start = new Date('2026-12-12T12:00:00.000Z');

    expect(limiter.checkAndHit('1.1.1.1', start)).toBe(true);
    expect(limiter.checkAndHit('1.1.1.1', new Date(start.getTime() + 500))).toBe(false);
    expect(limiter.checkAndHit('1.1.1.1', new Date(start.getTime() + 1001))).toBe(true);
  });

  it('экспортирует лимиты из ТЗ', () => {
    expect(LOCKOUT_MAX_FAILURES).toBe(5);
    expect(IP_RATE_LIMIT_MAX).toBeGreaterThan(LOCKOUT_MAX_FAILURES);
  });
});
