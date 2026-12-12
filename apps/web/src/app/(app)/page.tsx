'use client';

import Link from 'next/link';
import { Card } from '@/components/ui';
import { moduleNav } from '@/lib/menu';
import { useMe } from '@/lib/use-me';

/** Главная: приветствие и карточки модулей, к которым выдан доступ. */
export default function HomePage() {
  const me = useMe();
  const items = moduleNav(me.data?.modules ?? []);

  if (items.length === 0) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 p-6 text-center">
        <h1 className="text-xl font-semibold">Нет доступных модулей</h1>
        <p className="text-sm text-muted-foreground">
          Обратитесь к администратору: вашей учётной записи не назначено ни одного права.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-xl font-semibold">Здравствуйте, {me.data?.user.fullName}</h1>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {items.map((item) => (
          <Link key={item.href} href={item.href}>
            <Card className="p-4 transition hover:bg-accent">
              <span className="font-medium">{item.label}</span>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
