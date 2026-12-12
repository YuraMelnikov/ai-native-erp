import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';
import { securityHeaders } from './src/lib/security-headers';

const nextConfig: NextConfig = {
  // standalone — минимальный образ для Docker; корень трассировки — монорепо, иначе не попадёт @erp/shared.
  output: 'standalone',
  outputFileTracingRoot: fileURLToPath(new URL('../../', import.meta.url)),
  transpilePackages: ['@erp/shared'],
  poweredByHeader: false,
  // next dev иначе пишет AGENTS.md в пакет при каждом запуске — служебный файл не для репозитория.
  agentRules: false,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders(process.env.NODE_ENV === 'development') }];
  },
  // Только для локальной разработки без Docker: в стенде и на проде /api проксирует nginx.
  async rewrites() {
    const target = process.env.API_PROXY_URL;
    return target ? [{ source: '/api/:path*', destination: `${target}/api/:path*` }] : [];
  },
};

export default nextConfig;
