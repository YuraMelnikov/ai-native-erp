'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { roleCreateSchema, roleUpdateSchema, type AccessLevel, type AccessLevels } from '@erp/shared';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { PermissionMatrix } from '@/components/admin/permission-matrix';
import { Modal } from '@/components/modal';
import { Alert, Button, Checkbox, Input, Label, Textarea } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { allMessages, useServerErrors } from '@/lib/form-errors';
import type { ModuleDefinition, RolePermissionView, RoleView } from '@/lib/types';

const textSchema = z.object({
  name: z.string().trim().min(1, 'Укажите название').max(100),
  description: z.string().trim().max(500),
});

type TextValues = z.infer<typeof textSchema>;
const SERVER_FIELDS = ['name', 'description'] as const;

function initialPermissions(role: RoleView | undefined): Record<string, AccessLevel> {
  const result: Record<string, AccessLevel> = {};
  for (const permission of role?.permissions ?? []) {
    if (!permission.unknown) result[permission.moduleKey] = permission.level;
  }
  return result;
}

export function RoleFormModal({
  role,
  modules,
  levels,
  onClose,
  onSaved,
}: {
  role?: RoleView;
  modules: ModuleDefinition[];
  levels: AccessLevels;
  onClose: () => void;
  onSaved: () => void;
}) {
  const queryClient = useQueryClient();
  const [permissions, setPermissions] = useState<Record<string, AccessLevel>>(() => initialPermissions(role));
  const [isActive, setIsActive] = useState(role?.isActive ?? true);
  const unknown: RolePermissionView[] = role?.permissions.filter((permission) => permission.unknown) ?? [];

  const form = useForm<TextValues>({
    resolver: zodResolver(textSchema),
    criteriaMode: 'all',
    defaultValues: { name: role?.name ?? '', description: role?.description ?? '' },
  });
  const server = useServerErrors(form, SERVER_FIELDS);

  const mutation = useMutation({
    mutationFn: (values: TextValues) => {
      const payloadPermissions = Object.fromEntries(
        Object.entries(permissions).filter(
          ([moduleKey, level]) => level !== 'none' && modules.some((module) => module.key === moduleKey),
        ),
      ) as Record<string, AccessLevel>;

      if (role) {
        const parsed = roleUpdateSchema.safeParse({
          name: values.name,
          description: values.description || null,
          permissions: payloadPermissions,
          isActive,
        });
        if (!parsed.success)
          throw new ApiError(400, 'validation', parsed.error.issues[0]?.message ?? 'Проверьте поля');
        return api.roles.update(role.id, parsed.data);
      }

      const parsed = roleCreateSchema.safeParse({
        name: values.name,
        description: values.description || null,
        permissions: payloadPermissions,
        isActive: true,
      });
      if (!parsed.success)
        throw new ApiError(400, 'validation', parsed.error.issues[0]?.message ?? 'Проверьте поля');
      return api.roles.create(parsed.data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] });
      toast.success(role ? 'Роль изменена' : 'Роль создана');
      onSaved();
    },
    onError: server.onError,
  });

  const { errors } = form.formState;

  return (
    <Modal
      open
      title={role ? `Роль «${role.name}»` : 'Новая роль'}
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
          <Button
            loading={mutation.isPending}
            onClick={form.handleSubmit((values) => {
              server.clear();
              mutation.mutate(values);
            })}
          >
            Сохранить
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Alert messages={server.general} />
        <div>
          <Label htmlFor="role-name">Название</Label>
          <Input id="role-name" autoFocus {...form.register('name')} aria-invalid={Boolean(errors.name)} />
          {allMessages(errors.name).map((message) => (
            <p key={message} className="mt-1 text-sm text-danger">
              {message}
            </p>
          ))}
        </div>
        <div>
          <Label htmlFor="role-description">Описание</Label>
          <Textarea
            id="role-description"
            rows={2}
            {...form.register('description')}
            aria-invalid={Boolean(errors.description)}
          />
          {allMessages(errors.description).map((message) => (
            <p key={message} className="mt-1 text-sm text-danger">
              {message}
            </p>
          ))}
        </div>
        {role ? (
          <>
            <label className="flex items-center gap-2 text-sm text-foreground-soft">
              <Checkbox checked={isActive} onChange={(event) => setIsActive(event.target.checked)} />
              Роль активна
            </label>
            <p className="text-xs text-muted-foreground">
              Выключенная роль не даёт доступ, даже если назначена пользователям.
            </p>
          </>
        ) : null}
        <div>
          <p className="mb-2 text-sm font-medium text-foreground-soft">Права по модулям</p>
          <p className="mb-2 text-xs text-muted-foreground">
            Уровень задаёт, что пользователь может делать в модуле: просмотр → изменение → полный.
          </p>
          <PermissionMatrix
            modules={modules}
            permissions={permissions}
            unknown={unknown}
            levels={levels}
            onChange={(moduleKey, level) => setPermissions((current) => ({ ...current, [moduleKey]: level }))}
          />
        </div>
      </div>
    </Modal>
  );
}
