'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { PASSWORD_MIN_LENGTH, passwordSchema } from '@erp/shared';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Alert, Button, Card, FieldError, Input, Label, Loading } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { splitApiIssues } from '@/lib/form-errors';
import type { MeResponse } from '@/lib/types';
import { useLogout } from '@/hooks/use-logout';
import { useRequireMe } from '@/hooks/use-require-me';

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Введите текущий пароль'),
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, 'Повторите новый пароль'),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Пароли не совпадают',
  });

type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

export default function ChangePasswordPage() {
  const me = useRequireMe(true);
  const router = useRouter();
  const queryClient = useQueryClient();
  const [general, setGeneral] = useState<string[]>([]);
  const form = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const change = useMutation({
    mutationFn: api.changePassword,
    onSuccess: () => {
      queryClient.setQueryData<MeResponse | null>(['me'], (old) =>
        old ? { ...old, user: { ...old.user, mustChangePassword: false } } : old,
      );
      toast.success('Пароль изменён');
      router.replace('/');
    },
    onError: (error: unknown) => {
      if (error instanceof ApiError) {
        const split = splitApiIssues(error, ['currentPassword', 'newPassword'] as const);
        split.fields.forEach((field) => form.setError(field.field, { message: field.message }));
        if (error.code === 'invalid_password') {
          form.setError('currentPassword', { message: error.message });
          setGeneral([]);
          return;
        }
        if (error.code === 'password_same') {
          form.setError('newPassword', { message: error.message });
          setGeneral([]);
          return;
        }
        setGeneral(split.general);
        return;
      }
      setGeneral(['Не удалось сменить пароль. Повторите попытку.']);
    },
  });

  const logout = useLogout();

  if (me.isLoading || !me.data) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loading />
      </div>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm space-y-6">
        <h1 className="text-center text-2xl font-semibold">Смена пароля</h1>

        <Card className="p-4 sm:p-6">
          <form
            className="space-y-4"
            onSubmit={form.handleSubmit((values) =>
              change.mutate({ currentPassword: values.currentPassword, newPassword: values.newPassword }),
            )}
            noValidate
          >
            {me.data.user.mustChangePassword ? (
              <Alert
                tone="info"
                messages={['Вы вошли с временным паролем. Придумайте свой, чтобы продолжить работу.']}
              />
            ) : null}
            <Alert messages={general} />
            <div>
              <Label htmlFor="currentPassword">Текущий пароль</Label>
              <Input
                id="currentPassword"
                type="password"
                autoComplete="current-password"
                autoFocus
                {...form.register('currentPassword')}
                aria-invalid={Boolean(form.formState.errors.currentPassword)}
              />
              <FieldError message={form.formState.errors.currentPassword?.message} />
            </div>
            <div>
              <Label htmlFor="newPassword">Новый пароль</Label>
              <Input
                id="newPassword"
                type="password"
                autoComplete="new-password"
                {...form.register('newPassword')}
                aria-invalid={Boolean(form.formState.errors.newPassword)}
              />
              <FieldError message={form.formState.errors.newPassword?.message} />
              <p className="mt-1 text-xs text-muted-foreground">
                Не короче {PASSWORD_MIN_LENGTH} символов: заглавная буква, цифра и специальный символ.
                Пароль должен отличаться от текущего.
              </p>
            </div>
            <div>
              <Label htmlFor="confirmPassword">Повторите новый пароль</Label>
              <Input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                {...form.register('confirmPassword')}
                aria-invalid={Boolean(form.formState.errors.confirmPassword)}
              />
              <FieldError message={form.formState.errors.confirmPassword?.message} />
            </div>
            <div className="flex flex-col gap-2 sm:flex-row-reverse">
              <Button type="submit" className="sm:flex-1" loading={change.isPending}>
                Сменить пароль
              </Button>
              {me.data.user.mustChangePassword ? (
                <Button variant="secondary" loading={logout.isPending} onClick={() => logout.mutate()}>
                  Выйти
                </Button>
              ) : (
                <Button variant="secondary" onClick={() => router.replace('/')}>
                  Отмена
                </Button>
              )}
            </div>
          </form>
        </Card>
      </div>
    </main>
  );
}
