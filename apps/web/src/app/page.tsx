'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { useMe } from '@/lib/use-me';

export default function HomePage() {
  const me = useMe();
  const router = useRouter();
  const queryClient = useQueryClient();
  const logout = useMutation({
    mutationFn: api.logout,
    onSuccess: () => {
      queryClient.setQueryData(['me'], null);
      router.replace('/login');
    },
  });

  useEffect(() => {
    if (me.isLoading) return;
    if (!me.data) {
      router.replace('/login');
      return;
    }
    if (me.data.user.mustChangePassword) {
      router.replace('/change-password');
      return;
    }
    const admin = me.data.modules.find((module) => module.key === 'admin');
    if (admin && admin.level !== 'none') router.replace('/admin/users');
  }, [me.isLoading, me.data, router]);

  if (me.isLoading || !me.data || me.data.user.mustChangePassword) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner />
      </div>
    );
  }

  const admin = me.data.modules.find((module) => module.key === 'admin');
  if (admin && admin.level !== 'none') {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner label="Открываем администрирование…" />
      </div>
    );
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-xl font-semibold">Нет доступных модулей</h1>
      <p className="text-sm text-muted-foreground">
        Обратитесь к администратору: вашей учётной записи не назначено ни одного права.
      </p>
      <button
        type="button"
        className="text-sm text-foreground-soft underline underline-offset-2"
        onClick={() => logout.mutate()}
        disabled={logout.isPending}
      >
        Выйти
      </button>
    </main>
  );
}
