'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { userCreateSchema, userUpdateSchema } from '@erp/shared';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Modal } from '@/components/modal';
import { Badge, Button, FieldError, Input, Label } from '@/components/ui';
import { api, ApiError, type UserCreatePayload, type UserUpdatePayload } from '@/lib/api';
import type { DepartmentView, RoleView, UserView } from '@/lib/types';

const textSchema = z.object({
  login: z.string().trim().toLowerCase().min(3, 'Не короче 3 символов').max(50),
  fullName: z.string().trim().min(1, 'Укажите ФИО').max(200),
  externalId: z.string().trim().max(100),
});

type TextValues = z.infer<typeof textSchema>;

function arraysEqual(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((value) => b.includes(value));
}

interface DepartmentOption {
  id: string;
  name: string;
  depth: number;
  archived: boolean;
}

function flattenDepartments(
  nodes: Array<DepartmentView & { children: unknown[] }>,
  depth = 0,
  result: DepartmentOption[] = [],
): DepartmentOption[] {
  for (const node of nodes) {
    result.push({ id: node.id, name: node.name, depth, archived: Boolean(node.archivedAt) });
    flattenDepartments(node.children as Array<DepartmentView & { children: unknown[] }>, depth + 1, result);
  }
  return result;
}

export function UserFormModal({
  user,
  roles,
  departments,
  onClose,
  onSaved,
}: {
  user?: UserView;
  roles: RoleView[];
  departments: DepartmentView[];
  onClose: () => void;
  onSaved: (temporaryPassword?: string) => void;
}) {
  const queryClient = useQueryClient();
  const [roleIds, setRoleIds] = useState<string[]>(user?.roleIds ?? []);
  const [departmentIds, setDepartmentIds] = useState<string[]>(user?.departmentIds ?? []);
  const [allDepartments, setAllDepartments] = useState(user?.allDepartments ?? false);
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<TextValues>({
    resolver: zodResolver(textSchema),
    defaultValues: {
      login: user?.login ?? '',
      fullName: user?.fullName ?? '',
      externalId: user?.externalId ?? '',
    },
  });

  const canEditProfile = user ? user.actions.editProfile.allowed : true;
  const canEditRoles = user ? user.actions.editRoles.allowed : true;
  const canEditDepartments = user ? user.actions.editDepartments.allowed : true;
  const canSetAllDepartments = user ? user.actions.setAllDepartments.allowed : true;

  const mutation = useMutation({
    mutationFn: (payload: UserCreatePayload | UserUpdatePayload) =>
      user ? api.users.update(user.id, payload as UserUpdatePayload) : api.users.create(payload as UserCreatePayload),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success(user ? 'Пользователь изменён' : 'Пользователь создан');
      const created = data as { temporaryPassword?: string };
      onSaved(typeof created.temporaryPassword === 'string' ? created.temporaryPassword : undefined);
    },
    onError: (error: unknown) => {
      const message = error instanceof ApiError ? error.message : 'Не удалось сохранить пользователя';
      setServerError(message);
      toast.error(message);
    },
  });

  const departmentOptions = flattenDepartments(
    // buildTree возвращает вложенные узлы; для чекбоксов нужен плоский список с отступом.
    (() => {
      const byId = new Map(departments.map((department) => [department.id, { ...department, children: [] as unknown[] }]));
      const roots: Array<DepartmentView & { children: unknown[] }> = [];
      for (const node of byId.values()) {
        const parent = node.parentId ? byId.get(node.parentId) : undefined;
        if (parent) parent.children.push(node);
        else roots.push(node);
      }
      return roots;
    })(),
  );

  function submit(values: TextValues): void {
    const normalizedExternalId = values.externalId || null;

    if (!user) {
      const parsed = userCreateSchema.safeParse({
        login: values.login,
        fullName: values.fullName,
        roleIds,
        departmentIds,
        allDepartments,
        externalId: normalizedExternalId,
      });
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          const path = issue.path[0];
          if (path === 'login' || path === 'fullName' || path === 'externalId') {
            form.setError(path, { message: issue.message });
          }
        }
        return;
      }
      setServerError(null);
      mutation.mutate(parsed.data);
      return;
    }

    const patch: UserUpdatePayload = {};
    if (canEditProfile) {
      if (values.fullName !== user.fullName) patch.fullName = values.fullName;
      if (normalizedExternalId !== user.externalId) patch.externalId = normalizedExternalId;
    }
    if (canEditRoles && !arraysEqual(roleIds, user.roleIds)) patch.roleIds = roleIds;
    if (canEditDepartments && !arraysEqual(departmentIds, user.departmentIds)) patch.departmentIds = departmentIds;
    if (canSetAllDepartments && allDepartments !== user.allDepartments) patch.allDepartments = allDepartments;

    if (Object.keys(patch).length === 0) {
      toast.info('Нет изменений');
      onClose();
      return;
    }

    const parsed = userUpdateSchema.safeParse(patch);
    if (!parsed.success) {
      setServerError(parsed.error.issues[0]?.message ?? 'Проверьте поля');
      return;
    }
    setServerError(null);
    mutation.mutate(parsed.data);
  }

  return (
    <Modal
      open
      title={user ? `Пользователь «${user.login}»` : 'Новый пользователь'}
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Отмена
          </Button>
          <Button loading={mutation.isPending} onClick={form.handleSubmit(submit)}>
            Сохранить
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {user ? (
          <p className="text-sm text-slate-500">
            Логин: <span className="font-mono">{user.login}</span>
          </p>
        ) : (
          <div>
            <Label htmlFor="user-login">Логин</Label>
            <Input id="user-login" autoFocus autoComplete="off" {...form.register('login')} />
            <FieldError message={form.formState.errors.login?.message} />
          </div>
        )}

        <div>
          <Label htmlFor="user-full-name">ФИО</Label>
          <Input id="user-full-name" disabled={!canEditProfile} {...form.register('fullName')} />
          <FieldError message={form.formState.errors.fullName?.message} />
          {!canEditProfile ? <p className="mt-1 text-xs text-slate-500">{user?.actions.editProfile.reason}</p> : null}
        </div>

        <div>
          <Label htmlFor="user-external-id">Внешний идентификатор</Label>
          <Input id="user-external-id" disabled={!canEditProfile} {...form.register('externalId')} />
          <FieldError message={form.formState.errors.externalId?.message} />
        </div>

        <fieldset disabled={!canEditRoles} className="rounded-md border border-slate-200 p-3">
          <legend className="px-1 text-sm font-medium text-slate-700">Роли</legend>
          {roles.length === 0 ? <p className="text-sm text-slate-500">Ролей нет.</p> : null}
          <div className="grid gap-1 sm:grid-cols-2">
            {roles.map((role) => (
              <label key={role.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-slate-300"
                  checked={roleIds.includes(role.id)}
                  onChange={(event) =>
                    setRoleIds((current) =>
                      event.target.checked ? [...current, role.id] : current.filter((id) => id !== role.id),
                    )
                  }
                />
                <span>{role.name}</span>
                {!role.isActive ? <Badge tone="slate">выключена</Badge> : null}
              </label>
            ))}
          </div>
          {!canEditRoles ? <p className="mt-1 text-xs text-slate-500">{user?.actions.editRoles.reason}</p> : null}
        </fieldset>

        <fieldset disabled={!canEditDepartments} className="rounded-md border border-slate-200 p-3">
          <legend className="px-1 text-sm font-medium text-slate-700">Подразделения</legend>
          <label className="mb-2 flex items-center gap-2 text-sm font-normal">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-slate-300"
              checked={allDepartments}
              disabled={!canSetAllDepartments}
              onChange={(event) => setAllDepartments(event.target.checked)}
            />
            Все подразделения
          </label>
          {!canSetAllDepartments ? <p className="mb-1 text-xs text-slate-500">{user?.actions.setAllDepartments.reason}</p> : null}
          <div className="space-y-1">
            {departmentOptions.map((department) => (
              <label
                key={department.id}
                className="flex items-center gap-2 text-sm"
                style={{ paddingLeft: `${department.depth * 16}px` }}
              >
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-slate-300"
                  checked={departmentIds.includes(department.id)}
                  disabled={allDepartments}
                  onChange={(event) =>
                    setDepartmentIds((current) =>
                      event.target.checked
                        ? [...current, department.id]
                        : current.filter((id) => id !== department.id),
                    )
                  }
                />
                <span>{department.name}</span>
                {department.archived ? <Badge tone="amber">архив</Badge> : null}
              </label>
            ))}
          </div>
          {!canEditDepartments ? <p className="mt-1 text-xs text-slate-500">{user?.actions.editDepartments.reason}</p> : null}
        </fieldset>

        {serverError ? <p className="text-sm text-red-600">{serverError}</p> : null}
      </div>
    </Modal>
  );
}
