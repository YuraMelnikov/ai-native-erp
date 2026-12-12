'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { Modal } from '@/components/modal';
import { Badge, Button, Spinner } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import type { UserView } from '@/lib/types';

export function TemporaryPasswordModal({ password, onClose }: { password: string; onClose: () => void }) {
  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(password);
      toast.success('Пароль скопирован');
    } catch {
      toast.error('Не удалось скопировать. Выделите пароль вручную.');
    }
  }

  return (
    <Modal
      open
      title="Временный пароль"
      onClose={onClose}
      footer={
        <Button onClick={onClose}>Готово</Button>
      }
    >
      <p className="text-sm text-slate-700">
        Пароль показывается один раз. Передайте его пользователю: при первом входе он обязан сменить пароль.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <code className="rounded-md bg-slate-100 px-3 py-2 font-mono text-sm">{password}</code>
        <Button variant="secondary" onClick={() => void copy()}>
          Скопировать
        </Button>
      </div>
    </Modal>
  );
}

export function UserSessionsModal({ user, onClose }: { user: UserView; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const sessions = useQuery({
    queryKey: ['user-sessions', user.id],
    queryFn: () => api.users.sessions(user.id),
  });

  const revoke = useMutation({
    mutationFn: () => api.users.revokeSessions(user.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-sessions', user.id] });
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setError(null);
      toast.success('Все сессии завершены');
    },
    onError: (mutationError: unknown) => {
      setError(mutationError instanceof ApiError ? mutationError.message : 'Не удалось завершить сессии');
    },
  });

  return (
    <Modal
      open
      title={`Сессии «${user.login}»`}
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Закрыть
          </Button>
          <Button
            variant="danger"
            loading={revoke.isPending}
            disabled={!user.actions.revokeSessions.allowed || (sessions.data?.sessions.length ?? 0) === 0}
            title={user.actions.revokeSessions.reason ?? undefined}
            onClick={() => revoke.mutate()}
          >
            Завершить все
          </Button>
        </>
      }
    >
      {sessions.isLoading ? <Spinner /> : null}
      {sessions.error ? <p className="text-sm text-red-600">Не удалось загрузить сессии</p> : null}
      {sessions.data && sessions.data.sessions.length === 0 ? (
        <p className="text-sm text-slate-500">Активных сессий нет.</p>
      ) : null}
      {sessions.data && sessions.data.sessions.length > 0 ? (
        <ul className="divide-y divide-slate-100">
          {sessions.data.sessions.map((session) => (
            <li key={session.id} className="py-2 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{session.userAgent ?? 'Неизвестное устройство'}</span>
                {session.remember ? <Badge tone="green">запомнено</Badge> : null}
              </div>
              <p className="text-xs text-slate-500">
                Вход: {formatDateTime(session.createdAt)} · активность: {formatDateTime(session.lastSeenAt)} · до{' '}
                {formatDateTime(session.expiresAt)}
              </p>
            </li>
          ))}
        </ul>
      ) : null}
      {!user.actions.revokeSessions.allowed ? (
        <p className="mt-2 text-xs text-slate-500">{user.actions.revokeSessions.reason}</p>
      ) : null}
      {error ? <p className="mt-2 text-sm text-red-600">{error}</p> : null}
    </Modal>
  );
}

export function UserActivityModal({ user, onClose }: { user: UserView; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const permit = user.isActive ? user.actions.deactivate : user.actions.activate;

  const mutation = useMutation({
    mutationFn: () => api.users.update(user.id, { isActive: !user.isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success(user.isActive ? 'Пользователь деактивирован' : 'Пользователь активирован');
      onClose();
    },
    onError: (mutationError: unknown) => {
      setError(mutationError instanceof ApiError ? mutationError.message : 'Не удалось изменить активность');
    },
  });

  return (
    <Modal
      open
      title={user.isActive ? 'Деактивировать пользователя?' : 'Активировать пользователя?'}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Отмена
          </Button>
          <Button
            variant={user.isActive ? 'danger' : 'primary'}
            loading={mutation.isPending}
            disabled={!permit.allowed}
            title={permit.reason ?? undefined}
            onClick={() => mutation.mutate()}
          >
            {user.isActive ? 'Деактивировать' : 'Активировать'}
          </Button>
        </>
      }
    >
      <p className="text-sm text-slate-700">
        {user.isActive
          ? `«${user.fullName}» не сможет войти, все его сессии будут завершены. Учётная запись не удаляется.`
          : `«${user.fullName}» снова сможет войти в систему.`}
      </p>
      {!permit.allowed ? <p className="mt-2 text-sm text-slate-500">{permit.reason}</p> : null}
      {error ? <p className="mt-2 text-sm text-red-600">{error}</p> : null}
    </Modal>
  );
}
