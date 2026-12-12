export interface Header {
  key: string;
  value: string;
}

/**
 * CSP для страниц: nonce выдаёт `src/proxy.ts` на каждый запрос, Next подставляет его в свои
 * инлайн-скрипты. `strict-dynamic` оставляет загрузку только скриптам с nonce и их потомкам,
 * поэтому `'unsafe-inline'` в script-src больше не нужен (F06).
 */
export function contentSecurityPolicy(nonce: string, dev: boolean): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${dev ? ' ws:' : ''}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

/**
 * Заголовки защиты для страниц веб-приложения (API ставит свои через helmet). CSP ставит
 * `src/proxy.ts` — ей нужен per-request nonce, статический заголовок из next.config не подходит.
 */
export function securityHeaders(dev: boolean): Header[] {
  const headers: Header[] = [
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  ];
  if (!dev) headers.push({ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' });
  return headers;
}
