'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { Alert } from '@/components/ui';
import { cn } from '@/lib/format';
import { adminNav } from '@/lib/menu';
import { useMe } from '@/hooks/use-me';

/** Раздел администрирования: вкладки по подстраницам вместо подпунктов в общем меню. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  const me = useMe();
  const pathname = usePathname();
  const admin = me.data?.modules.find((module) => module.key === 'admin');

  // Меню модуль уже скрыло; сюда попадают по прямой ссылке — объясняем, а не показываем пустой экран.
  if (!admin || admin.level === 'none') {
    return (
      <div className="mx-auto max-w-xl" data-testid="forbidden">
        <Alert messages={['Нет доступа к модулю «Администрирование». Обратитесь к администратору.']} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      {/* Линия — внутренней тенью, а не border-b с -mb-px у ссылок: выход ссылок на 1px за низ при
          overflow-x-auto (он делает и overflow-y: auto) давал вертикальную полосу прокрутки. */}
      <nav
        className="flex gap-1 overflow-x-auto overflow-y-hidden shadow-[inset_0_-1px_0_var(--color-border)]"
        aria-label="Администрирование"
      >
        {adminNav(me.data?.modules ?? []).map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'whitespace-nowrap border-b-2 px-3 py-2 text-sm',
              pathname.startsWith(item.href)
                ? 'border-primary font-medium text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {item.label}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
