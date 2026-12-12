import { describe, expect, it } from 'vitest';
import {
  readSessionToken,
  serializeClearedSessionCookie,
  serializeSessionCookie,
} from '../../src/auth/plugin.js';
import { SESSION_COOKIE } from '../../src/auth/sessions.js';

describe('cookie сессии', () => {
  const expiresAt = new Date('2026-12-13T00:00:00.000Z');

  it('ставит httpOnly, SameSite=Lax, путь / и срок', () => {
    const cookie = serializeSessionCookie('token-value', expiresAt, true);
    expect(cookie).toContain(`${SESSION_COOKIE}=token-value`);
    expect(cookie).toContain('Path=/');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain(`Expires=${expiresAt.toUTCString()}`);
    expect(cookie).toContain('Secure');
  });

  it('без Secure в разработке', () => {
    expect(serializeSessionCookie('token', expiresAt, false)).not.toContain('Secure');
  });

  it('очищает cookie', () => {
    const cookie = serializeClearedSessionCookie(true);
    expect(cookie).toContain(`${SESSION_COOKIE}=`);
    expect(cookie).toContain('Max-Age=0');
    expect(cookie).toContain('Secure');
  });

  it('читает токен из заголовка Cookie', () => {
    expect(readSessionToken(`${SESSION_COOKIE}=abc123`)).toBe('abc123');
    expect(readSessionToken(`a=1; ${SESSION_COOKIE}=abc123; b=2`)).toBe('abc123');
    expect(readSessionToken('other=1')).toBeNull();
    expect(readSessionToken(undefined)).toBeNull();
    expect(readSessionToken(`${SESSION_COOKIE}=`)).toBeNull();
  });
});
