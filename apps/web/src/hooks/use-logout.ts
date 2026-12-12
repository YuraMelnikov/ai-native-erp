'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { api } from '../lib/api';

/**
 * Выход из системы: гасим сессию, сбрасываем кеш пользователя и уводим на вход.
 * Один сценарий на меню пользователя и экран обязательной смены пароля.
 */
export function useLogout() {
  const router = useRouter();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: api.logout,
    onSuccess: () => {
      queryClient.setQueryData(['me'], null);
      queryClient.clear();
      router.replace('/login');
    },
    onError: () => toast.error('Не удалось выйти. Повторите попытку.'),
  });
}
