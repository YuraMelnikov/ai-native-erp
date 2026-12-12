import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { proxy } from '../src/proxy.js';

function nonceOf(response: ReturnType<typeof proxy>): string {
  const csp = response.headers.get('content-security-policy') ?? '';
  return /'nonce-([^']+)'/.exec(csp)?.[1] ?? '';
}

describe('proxy: CSP с nonce', () => {
  it('ставит CSP с непустым nonce и без unsafe-inline в script-src', () => {
    const response = proxy(new NextRequest('http://localhost/login'));
    const csp = response.headers.get('content-security-policy') ?? '';

    expect(nonceOf(response)).not.toBe('');
    expect(csp).toContain("'strict-dynamic'");
    expect(csp).not.toContain("script-src 'self' 'unsafe-inline'");
  });

  it('выдаёт новый nonce на каждый запрос', () => {
    const first = nonceOf(proxy(new NextRequest('http://localhost/login')));
    const second = nonceOf(proxy(new NextRequest('http://localhost/login')));
    expect(first).not.toBe(second);
  });
});
