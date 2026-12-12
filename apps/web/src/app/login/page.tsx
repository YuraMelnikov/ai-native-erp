'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { loginSchema } from '@erp/shared';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';
import { Button, FieldError, Input, Label, Spinner } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import type { MeResponse } from '@/lib/types';
import { useMe } from '@/lib/use-me';

type LoginValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const me = useMe();
  const router = useRouter();
  const queryClient = useQueryClient();
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { login: '', password: '', remember: false },
  });

  const login = useMutation({
    mutationFn: api.login,
    onSuccess: (data: MeResponse) => {
      queryClient.setQueryData(['me'], data);
      router.replace(data.user.mustChangePassword ? '/change-password' : '/');
    },
    onError: (error: unknown) => {
      if (error instanceof ApiError) {
        for (const issue of error.issues) {
          if (issue.path === 'login' || issue.path === 'password') {
            form.setError(issue.path, { message: issue.message });
          }
        }
        toast.error(error.message);
        return;
      }
      toast.error('Не удалось войти. Повторите попытку.');
    },
  });

  useEffect(() => {
    if (!me.data) return;
    router.replace(me.data.user.mustChangePassword ? '/change-password' : '/');
  }, [me.data, router]);

  if (me.isLoading || me.data) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner />
      </div>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-xl font-semibold">Вход в ERP</h1>
        <p className="mt-1 text-sm text-slate-500">Логин и пароль выдаёт администратор.</p>

        <form
          className="mt-5 space-y-4"
          onSubmit={form.handleSubmit((values) => login.mutate(values))}
          noValidate
        >
          <div>
            <Label htmlFor="login">Логин</Label>
            <Input
              id="login"
              autoComplete="username"
              autoFocus
              {...form.register('login')}
              aria-invalid={Boolean(form.formState.errors.login)}
            />
            <FieldError message={form.formState.errors.login?.message} />
          </div>

          <div>
            <Label htmlFor="password">Пароль</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              {...form.register('password')}
              aria-invalid={Boolean(form.formState.errors.password)}
            />
            <FieldError message={form.formState.errors.password?.message} />
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" className="h-4 w-4 rounded border-slate-300" {...form.register('remember')} />
            Запомнить это устройство
          </label>

          <Button type="submit" className="w-full" loading={login.isPending}>
            Войти
          </Button>
        </form>
      </div>
    </main>
  );
}
