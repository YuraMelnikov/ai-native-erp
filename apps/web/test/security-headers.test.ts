import { describe, expect, it } from 'vitest';
import { securityHeaders } from '../security-headers.js';

describe('securityHeaders', () => {
  it('ставит CSP с запретом встраивания', () => {
    const headers = securityHeaders(false);
    expect(headers.find((h) => h.key === 'Content-Security-Policy')?.value).toContain(
      "frame-ancestors 'none'",
    );
    expect(headers.find((h) => h.key === 'X-Frame-Options')?.value).toBe('DENY');
  });

  it('не ставит HSTS в dev', () => {
    expect(securityHeaders(true).some((h) => h.key === 'Strict-Transport-Security')).toBe(false);
  });
});
