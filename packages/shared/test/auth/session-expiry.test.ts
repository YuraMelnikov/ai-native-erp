import { describe, expect, it } from 'vitest';
import {
  REMEMBER_SESSION_TTL_MS,
  SESSION_TTL_MS,
  sessionExpiresAt,
} from '../../src/auth/session-expiry.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

describe('sessionExpiresAt', () => {
  it('обычная сессия живёт 12 часов', () => {
    const now = new Date('2026-12-12T12:00:00.000Z');
    expect(sessionExpiresAt(now, false)).toEqual(new Date('2026-12-13T00:00:00.000Z'));
    expect(SESSION_TTL_MS).toBe(12 * HOUR);
  });

  it('«Запомнить это устройство» живёт 7 дней', () => {
    const now = new Date('2026-12-12T12:00:00.000Z');
    expect(sessionExpiresAt(now, true)).toEqual(new Date('2026-12-19T12:00:00.000Z'));
    expect(REMEMBER_SESSION_TTL_MS).toBe(7 * DAY);
  });

  it('не меняет переданную дату', () => {
    const now = new Date('2026-12-12T12:00:00.000Z');
    const before = now.getTime();
    sessionExpiresAt(now, true);
    expect(now.getTime()).toBe(before);
  });
});
