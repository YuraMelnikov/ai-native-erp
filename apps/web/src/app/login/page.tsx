'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { loginSchema } from '@erp/shared';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { Alert, Button, Card, Checkbox, FieldError, Input, Label, Loading } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { splitApiIssues } from '@/lib/form-errors';
import type { MeResponse } from '@/lib/types';
import { useMe } from '@/hooks/use-me';

type LoginValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const me = useMe();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [general, setGeneral] = useState<string[]>([]);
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
        const split = splitApiIssues(error, ['login', 'password'] as const);
        split.fields.forEach((field) => form.setError(field.field, { message: field.message }));
        setGeneral(split.general);
        return;
      }
      setGeneral(['Не удалось войти. Повторите попытку.']);
    },
  });

  useEffect(() => {
    if (!me.data) return;
    router.replace(me.data.user.mustChangePassword ? '/change-password' : '/');
  }, [me.data, router]);

  if (me.isLoading || me.data) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loading />
      </div>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-semibold">ERP</h1>
          <p className="mt-1 text-sm text-muted-foreground">Вход в систему</p>
        </div>

        <Card className="p-4 sm:p-6">
          <form
            className="space-y-4"
            onSubmit={form.handleSubmit((values) => login.mutate(values))}
            noValidate
          >
            <Alert messages={general} />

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

            <label className="flex items-center gap-2 text-sm text-foreground-soft">
              <Checkbox {...form.register('remember')} />
              Запомнить это устройство
            </label>

            <Button type="submit" className="w-full" loading={login.isPending}>
              Войти
            </Button>
          </form>
        </Card>

        <p className="text-center text-xs text-muted-foreground">
          «Запомнить» — только на личном устройстве: вход сохранится на 7 дней.
        </p>
      </div>
    </main>
  );
}
