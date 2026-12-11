export interface Header {
  key: string;
  value: string;
}

/**
 * Заголовки защиты для страниц веб-приложения (API ставит свои через helmet).
 * script-src с 'unsafe-inline': App Router вставляет инлайн-скрипты с данными страницы; nonce потребовал бы
 * динамического рендера каждой страницы. От XSS защищает в первую очередь то, что HTML из данных не вставляется
 * (React экранирует, dangerouslySetInnerHTML запрещён линтером); CSP здесь — второй рубеж и запрет встраивания.
 */
export function securityHeaders(dev: boolean): Header[] {
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${dev ? ' ws:' : ''}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
  const headers: Header[] = [
    { key: 'Content-Security-Policy', value: csp },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  ];
  if (!dev) headers.push({ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' });
  return headers;
}
