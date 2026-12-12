'use client';

import Link from 'next/link';
import { Card, EmptyState, PageHeader, Spinner } from '@/components/ui';
import { adminNav } from '@/lib/menu';
import { useMe } from '@/lib/use-me';

export default function AdminIndexPage() {
  const me = useMe();
  const items = adminNav(me.data?.modules ?? []);

  if (me.isLoading) {
    return (
      <div className="flex justify-center">
        <Spinner />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Администрирование" description="Выберите раздел." />

      {items.length === 0 ? (
        <EmptyState
          title="Нет доступных разделов"
          description="У вашей роли нет прав на администрирование."
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <Link key={item.href} href={item.href}>
              <Card className="p-4 transition hover:bg-accent">
                <span className="font-medium">{item.label}</span>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
