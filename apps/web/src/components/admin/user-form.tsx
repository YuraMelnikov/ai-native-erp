'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  MODULES,
  effectiveLevels,
  userActions,
  userCreateSchema,
  userUpdateSchema,
  type AccessLevels,
} from '@erp/shared';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Modal } from '@/components/modal';
import { Alert, Badge, Button, Checkbox, Input, Label } from '@/components/ui';
import { AccessLevelsPanel } from './effective-access';
import { api, type UserCreatePayload, type UserUpdatePayload } from '@/lib/api';
import { levelsOf } from '@/lib/access';
import { blockHints, hintId, permitState } from '@/lib/field-access';
import { allMessages, useServerErrors } from '@/lib/form-errors';
import type { DepartmentView, RoleView, UserView } from '@/lib/types';
import { useMe } from '@/lib/use-me';

const textSchema = z.object({
  login: z.string().trim().toLowerCase().min(3, 'Не короче 3 символов').max(50),
  fullName: z.string().trim().min(1, 'Укажите ФИО').max(200),
  externalId: z.string().trim().max(100),
});

type TextValues = z.infer<typeof textSchema>;
const SERVER_FIELDS = ['login', 'fullName', 'externalId'] as const;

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

/** Причины блокировки под полем; id строки — `${prefix}-${индекс}`, на него ссылаются поля через aria-describedby. */
function Hints({ prefix, items }: { prefix: string; items: string[] }) {
  return (
    <>
      {items.map((hint, index) => (
        <p key={hint} id={`${prefix}-${index}`} className="mt-1 text-xs text-muted-foreground">
          {hint}
        </p>
      ))}
    </>
  );
}

function FieldMessages({ messages }: { messages: string[] }) {
  if (messages.length === 0) return null;
  return (
    <ul role="alert" className="mt-1 space-y-0.5 text-sm text-danger">
      {messages.map((message) => (
        <li key={message}>{message}</li>
      ))}
    </ul>
  );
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
  const me = useMe();
  const [roleIds, setRoleIds] = useState<string[]>(user?.roleIds ?? []);
  const [departmentIds, setDepartmentIds] = useState<string[]>(user?.departmentIds ?? []);
  const [allDepartments, setAllDepartments] = useState(user?.allDepartments ?? false);

  const form = useForm<TextValues>({
    resolver: zodResolver(textSchema),
    criteriaMode: 'all',
    defaultValues: {
      login: user?.login ?? '',
      fullName: user?.fullName ?? '',
      externalId: user?.externalId ?? '',
    },
  });
  const server = useServerErrors(form, SERVER_FIELDS);

  // Создание: прав на запись у нового пользователя нет — считаем их по своим уровням теми же правилами.
  const levels: AccessLevels = levelsOf(me.data?.modules ?? []);
  const actions = user ? user.actions : userActions({ id: me.data?.user.id ?? '', levels }, null);
  const profileState = permitState(actions.editProfile);
  const rolesState = permitState(actions.editRoles);
  const departmentsState = permitState(actions.editDepartments);
  const allState = permitState(actions.setAllDepartments);
  const ids = useId();
  const profileHints = blockHints([profileState]);
  const rolesHints = blockHints([rolesState]);
  const deptHints = blockHints([departmentsState, allState]);

  // Предпросмотр: те же правила, что проверяет сервер — максимум по активным ролям.
  const selectedRoles = roles.filter((role) => roleIds.includes(role.id));
  const effective = effectiveLevels(selectedRoles);
  const accessEntries = MODULES.map((module) => ({
    key: module.key,
    title: module.title,
    level: effective[module.key],
  }));

  const mutation = useMutation({
    mutationFn: (payload: UserCreatePayload | UserUpdatePayload) =>
      user
        ? api.users.update(user.id, payload as UserUpdatePayload)
        : api.users.create(payload as UserCreatePayload),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success(user ? 'Пользователь изменён' : 'Пользователь создан');
      const created = data as { temporaryPassword?: string };
      onSaved(typeof created.temporaryPassword === 'string' ? created.temporaryPassword : undefined);
    },
    onError: server.onError,
  });

  const departmentOptions = flattenDepartments(
    // buildTree возвращает вложенные узлы; для чекбоксов нужен плоский список с отступом.
    (() => {
      const byId = new Map(
        departments.map((department) => [department.id, { ...department, children: [] as unknown[] }]),
      );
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
      server.clear();
      mutation.mutate(parsed.data);
      return;
    }

    const patch: UserUpdatePayload = {};
    if (profileState.disabled === false) {
      if (values.fullName !== user.fullName) patch.fullName = values.fullName;
      if (normalizedExternalId !== user.externalId) patch.externalId = normalizedExternalId;
    }
    if (!rolesState.disabled && !arraysEqual(roleIds, user.roleIds)) patch.roleIds = roleIds;
    if (!departmentsState.disabled && !arraysEqual(departmentIds, user.departmentIds))
      patch.departmentIds = departmentIds;
    if (!allState.disabled && allDepartments !== user.allDepartments) patch.allDepartments = allDepartments;

    if (Object.keys(patch).length === 0) {
      toast.info('Нет изменений');
      onClose();
      return;
    }

    const parsed = userUpdateSchema.safeParse(patch);
    if (!parsed.success) {
      server.setGeneral([parsed.error.issues[0]?.message ?? 'Проверьте поля']);
      return;
    }
    server.clear();
    mutation.mutate(parsed.data);
  }

  const { errors } = form.formState;

  return (
    <Modal
      open
      title={user ? `Пользователь «${user.login}»` : 'Новый пользователь'}
      onClose={() => {
        server.clear();
        onClose();
      }}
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
        <Alert messages={server.general} />

        <div className="grid gap-4 lg:grid-cols-[1fr_16rem]">
          <div className="space-y-4">
            {user ? (
              <p className="text-sm text-muted-foreground">
                Логин: <span className="font-mono">{user.login}</span>
              </p>
            ) : (
              <div>
                <Label htmlFor="user-login">Логин</Label>
                <Input id="user-login" autoFocus autoComplete="off" {...form.register('login')} />
                <FieldMessages messages={allMessages(errors.login)} />
              </div>
            )}

            <div>
              <Label htmlFor="user-full-name">ФИО</Label>
              <Input
                id="user-full-name"
                disabled={profileState.disabled}
                aria-describedby={hintId(`${ids}-profile`, profileHints, profileState)}
                {...form.register('fullName')}
              />
              <FieldMessages messages={allMessages(errors.fullName)} />
              <Hints prefix={`${ids}-profile`} items={profileHints} />
            </div>

            <div>
              <Label htmlFor="user-external-id">Внешний идентификатор</Label>
              <Input
                id="user-external-id"
                disabled={profileState.disabled}
                aria-describedby={hintId(`${ids}-profile`, profileHints, profileState)}
                {...form.register('externalId')}
              />
              <FieldMessages messages={allMessages(errors.externalId)} />
              <p className="mt-1 text-xs text-muted-foreground">
                Для синхронизации с 1С. Можно оставить пустым.
              </p>
            </div>

            <fieldset
              disabled={rolesState.disabled}
              aria-describedby={hintId(`${ids}-roles`, rolesHints, rolesState)}
              className="rounded-md border border-border p-3"
            >
              <legend className="px-1 text-sm font-medium text-foreground-soft">Роли</legend>
              <p className="mb-2 text-xs text-muted-foreground">
                Права по активным ролям суммируются: действует максимальный уровень.
              </p>
              {roles.length === 0 ? <p className="text-sm text-muted-foreground">Ролей нет.</p> : null}
              <div className="grid gap-1 sm:grid-cols-2">
                {roles.map((role) => (
                  <label key={role.id} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={roleIds.includes(role.id)}
                      onChange={(event) =>
                        setRoleIds((current) =>
                          event.target.checked
                            ? [...current, role.id]
                            : current.filter((id) => id !== role.id),
                        )
                      }
                    />
                    <span>{role.name}</span>
                    {!role.isActive ? <Badge tone="slate">выключена</Badge> : null}
                  </label>
                ))}
              </div>
              <Hints prefix={`${ids}-roles`} items={rolesHints} />
            </fieldset>

            <fieldset
              disabled={departmentsState.disabled}
              aria-describedby={hintId(`${ids}-depts`, deptHints, departmentsState)}
              className="rounded-md border border-border p-3"
            >
              <legend className="px-1 text-sm font-medium text-foreground-soft">Подразделения</legend>
              <label className="mb-2 flex items-center gap-2 text-sm font-normal">
                <Checkbox
                  checked={allDepartments}
                  disabled={allState.disabled}
                  aria-describedby={hintId(`${ids}-depts`, deptHints, allState)}
                  onChange={(event) => setAllDepartments(event.target.checked)}
                />
                Все подразделения
              </label>
              <p className="mb-2 text-xs text-muted-foreground">
                Даёт видимость данных всех подразделений; выбор ниже игнорируется.
              </p>
              <div className="space-y-1">
                {departmentOptions.map((department) => (
                  <label
                    key={department.id}
                    className="flex items-center gap-2 text-sm"
                    style={{ paddingLeft: `${department.depth * 16}px` }}
                  >
                    <Checkbox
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
              <Hints prefix={`${ids}-depts`} items={deptHints} />
            </fieldset>
          </div>

          <AccessLevelsPanel
            className="self-start lg:sticky lg:top-0"
            title="Итоговый доступ"
            entries={accessEntries}
            hint="Максимум по активным ролям; выключенные роли не учитываются."
          />
        </div>
      </div>
    </Modal>
  );
}
