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
import { Alert, Button, Input, Label } from '@/components/ui';
import { AccessLevelsPanel } from './effective-access';
import {
  DepartmentsField,
  FieldMessages,
  Hints,
  RolesField,
  flattenDepartments,
} from './user-form-options';
import { api, type UserCreatePayload, type UserUpdatePayload } from '@/lib/api';
import { levelsOf } from '@/lib/access';
import { blockHints, hintId, permitState } from '@/lib/field-access';
import { allMessages, useServerErrors } from '@/lib/form-errors';
import type { DepartmentView, RoleView, UserView } from '@/lib/types';
import { blockedRoleAssignments } from '@/lib/user-role-options';
import { useMe } from '@/hooks/use-me';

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
  const blockedRoles = user ? [] : blockedRoleAssignments({ id: me.data?.user.id ?? '', levels }, roles, roleIds);
  const disabledRoleIds = new Set(blockedRoles.map((item) => item.id));
  const roleReasons = new Map(blockedRoles.map((item) => [item.id, item.reason]));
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
                <Input
                  id="user-login"
                  autoFocus
                  autoComplete="off"
                  {...form.register('login')}
                  aria-invalid={Boolean(errors.login)}
                />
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
                aria-invalid={Boolean(errors.fullName)}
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
                aria-invalid={Boolean(errors.externalId)}
              />
              <FieldMessages messages={allMessages(errors.externalId)} />
              <p className="mt-1 text-xs text-muted-foreground">
                Для синхронизации с 1С. Можно оставить пустым.
              </p>
            </div>

            <RolesField
              roles={roles}
              selected={roleIds}
              onToggle={(roleId, checked) =>
                setRoleIds((current) =>
                  checked ? [...current, roleId] : current.filter((id) => id !== roleId),
                )
              }
              state={rolesState}
              hints={rolesHints}
              hintPrefix={`${ids}-roles`}
              disabledIds={disabledRoleIds}
              reasons={roleReasons}
            />

            <DepartmentsField
              departments={departmentOptions}
              selected={departmentIds}
              allDepartments={allDepartments}
              onToggle={(departmentId, checked) =>
                setDepartmentIds((current) =>
                  checked ? [...current, departmentId] : current.filter((id) => id !== departmentId),
                )
              }
              onAllChange={setAllDepartments}
              state={departmentsState}
              allState={allState}
              hints={deptHints}
              hintPrefix={`${ids}-depts`}
            />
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
