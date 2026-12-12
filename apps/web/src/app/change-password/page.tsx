'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { passwordSchema } from '@erp/shared';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Alert, Banner, Button, FieldError, Input, Label, Spinner } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { splitApiIssues } from '@/lib/form-errors';
import type { MeResponse } from '@/lib/types';
import { useRequireMe } from '@/lib/use-require-me';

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

  if (me.isLoading || !me.data) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner />
      </div>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-md rounded-xl border border-border bg-surface p-6 shadow-sm">
        <h1 className="text-xl font-semibold">Смена пароля</h1>
        {me.data.user.mustChangePassword ? (
          <Banner tone="warning" className="mt-2">
            Сейчас действует временный пароль. Смените его, чтобы продолжить работу.
          </Banner>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">Новый пароль должен отличаться от текущего.</p>
        )}

        <form
          className="mt-5 space-y-4"
          onSubmit={form.handleSubmit((values) =>
            change.mutate({ currentPassword: values.currentPassword, newPassword: values.newPassword }),
          )}
          noValidate
        >
          <Alert messages={general} />
          <div>
            <Label htmlFor="currentPassword">Текущий пароль</Label>
            <Input
              id="currentPassword"
              type="password"
              autoComplete="current-password"
              autoFocus
              {...form.register('currentPassword')}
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
            />
            <FieldError message={form.formState.errors.newPassword?.message} />
            <p className="mt-1 text-xs text-muted-foreground">
              Не короче 10 символов: заглавная буква, цифра и специальный символ.
            </p>
          </div>
          <div>
            <Label htmlFor="confirmPassword">Повторите новый пароль</Label>
            <Input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              {...form.register('confirmPassword')}
            />
            <FieldError message={form.formState.errors.confirmPassword?.message} />
          </div>
          <Button type="submit" className="w-full" loading={change.isPending}>
            Сменить пароль
          </Button>
        </form>
      </div>
    </main>
  );
}
