'use client';

import Link from 'next/link';
import { Card, EmptyState } from '@/components/ui';
import { moduleNav } from '@/lib/menu';
import { useMe } from '@/hooks/use-me';

/** Главная: приветствие и карточки модулей, к которым выдан доступ. */
export default function HomePage() {
  const me = useMe();
  const items = moduleNav(me.data?.modules ?? []);

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <h1 className="text-xl font-semibold">Нет доступных модулей</h1>
        <EmptyState title="Обратитесь к администратору" description="Права к модулям не назначены." />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-xl font-semibold">Здравствуйте, {me.data?.user.fullName}</h1>
      <div className="grid gap-4 sm:grid-cols-2">
        {items.map((item) => (
          <Link key={item.href} href={item.href}>
            <Card className="p-4 transition-colors hover:border-faint sm:p-6">
              <span className="font-medium">{item.label}</span>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
