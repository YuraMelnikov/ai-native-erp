import { NextResponse, type NextRequest } from 'next/server';
import { contentSecurityPolicy } from './lib/security-headers';

/**
 * CSP с nonce на каждый запрос. Next берёт nonce из этого же заголовка в request-заголовках
 * и добавляет его к своим инлайн-скриптам, поэтому `script-src 'unsafe-inline'` не нужен.
 */
export function proxy(request: NextRequest): NextResponse {
  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV === 'development';
  const csp = contentSecurityPolicy(nonce, dev);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

export const config = {
  // Статике и API-прокси CSP не нужен: их отдаёт Next/nginx.
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
};
