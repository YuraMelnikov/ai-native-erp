import { describe, expect, it } from 'vitest';
import { contentSecurityPolicy, securityHeaders } from '../src/lib/security-headers.js';

function scriptDirective(csp: string): string {
  return csp.split(';').find((part) => part.trim().startsWith('script-src')) ?? '';
}

describe('securityHeaders', () => {
  it('CSP со script-src ушла в proxy (нужен per-request nonce)', () => {
    expect(securityHeaders(false).some((header) => header.key === 'Content-Security-Policy')).toBe(false);
  });

  it('ставит запрет встраивания и HSTS вне dev', () => {
    expect(securityHeaders(false).find((header) => header.key === 'X-Frame-Options')?.value).toBe('DENY');
    expect(securityHeaders(false).some((header) => header.key === 'Strict-Transport-Security')).toBe(true);
    expect(securityHeaders(true).some((header) => header.key === 'Strict-Transport-Security')).toBe(false);
  });
});

describe('contentSecurityPolicy', () => {
  it('разрешает инлайн-скрипты только через nonce и strict-dynamic', () => {
    const script = scriptDirective(contentSecurityPolicy('test-nonce', false));
    expect(script).toContain("'nonce-test-nonce'");
    expect(script).toContain("'strict-dynamic'");
    expect(script).not.toContain("'unsafe-inline'");
    expect(script).not.toContain("'unsafe-eval'");
    expect(contentSecurityPolicy('test-nonce', false)).toContain("frame-ancestors 'none'");
  });

  it('в dev добавляет только unsafe-eval для HMR', () => {
    expect(scriptDirective(contentSecurityPolicy('test-nonce', true))).toContain("'unsafe-eval'");
    expect(scriptDirective(contentSecurityPolicy('test-nonce', true))).not.toContain("'unsafe-inline'");
  });
});
