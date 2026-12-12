import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Providers } from '@/components/providers';
import './globals.css';

export const metadata: Metadata = {
  title: 'ERP',
  description: 'ERP производственной компании',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

// CSP-нонс выдаётся на запрос (src/proxy.ts), поэтому статическая генерация страниц
// запекала бы инлайн-скрипты без nonce и браузер их бы блокировал.
export const dynamic = 'force-dynamic';

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru">
      <body className="min-h-screen bg-background text-foreground antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
