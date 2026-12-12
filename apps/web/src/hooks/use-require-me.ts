'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useMe } from './use-me';

/** Гейт для страниц под оболочкой: без входа — на /login, с временным паролем — на смену. */
export function useRequireMe(allowMustChange = false) {
  const me = useMe();
  const router = useRouter();

  useEffect(() => {
    if (me.isLoading) return;
    if (!me.data) {
      router.replace('/login');
      return;
    }
    if (!allowMustChange && me.data.user.mustChangePassword) router.replace('/change-password');
  }, [me.isLoading, me.data, allowMustChange, router]);

  return me;
}
