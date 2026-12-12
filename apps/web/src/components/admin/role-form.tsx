'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { roleCreateSchema, roleUpdateSchema, type AccessLevel } from '@erp/shared';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { PermissionMatrix } from '@/components/admin/permission-matrix';
import { Modal } from '@/components/modal';
import { Button, FieldError, Input, Label, Textarea } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import type { ModuleDefinition, RolePermissionView, RoleView } from '@/lib/types';

const textSchema = z.object({
  name: z.string().trim().min(1, 'Укажите название').max(100),
  description: z.string().trim().max(500),
});

type TextValues = z.infer<typeof textSchema>;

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
  actorLevel,
  onClose,
  onSaved,
}: {
  role?: RoleView;
  modules: ModuleDefinition[];
  actorLevel: AccessLevel;
  onClose: () => void;
  onSaved: () => void;
}) {
  const queryClient = useQueryClient();
  const [permissions, setPermissions] = useState<Record<string, AccessLevel>>(() => initialPermissions(role));
  const [isActive, setIsActive] = useState(role?.isActive ?? true);
  const [serverError, setServerError] = useState<string | null>(null);
  const unknown: RolePermissionView[] = role?.permissions.filter((permission) => permission.unknown) ?? [];

  const form = useForm<TextValues>({
    resolver: zodResolver(textSchema),
    defaultValues: { name: role?.name ?? '', description: role?.description ?? '' },
  });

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
        if (!parsed.success) throw new ApiError(400, 'validation', parsed.error.issues[0]?.message ?? 'Проверьте поля');
        return api.roles.update(role.id, parsed.data);
      }

      const parsed = roleCreateSchema.safeParse({
        name: values.name,
        description: values.description || null,
        permissions: payloadPermissions,
        isActive: true,
      });
      if (!parsed.success) throw new ApiError(400, 'validation', parsed.error.issues[0]?.message ?? 'Проверьте поля');
      return api.roles.create(parsed.data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] });
      toast.success(role ? 'Роль изменена' : 'Роль создана');
      onSaved();
    },
    onError: (error: unknown) => {
      const message = error instanceof ApiError ? error.message : 'Не удалось сохранить роль.';
      setServerError(message);
      toast.error(message);
    },
  });

  return (
    <Modal
      open
      title={role ? `Роль «${role.name}»` : 'Новая роль'}
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Отмена
          </Button>
          <Button loading={mutation.isPending} onClick={form.handleSubmit((values) => mutation.mutate(values))}>
            Сохранить
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <Label htmlFor="role-name">Название</Label>
          <Input id="role-name" autoFocus {...form.register('name')} />
          <FieldError message={form.formState.errors.name?.message} />
        </div>
        <div>
          <Label htmlFor="role-description">Описание</Label>
          <Textarea id="role-description" rows={2} {...form.register('description')} />
          <FieldError message={form.formState.errors.description?.message} />
        </div>
        {role ? (
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-slate-300"
              checked={isActive}
              onChange={(event) => setIsActive(event.target.checked)}
            />
            Роль активна
          </label>
        ) : null}
        <div>
          <p className="mb-2 text-sm font-medium text-slate-700">Права по модулям</p>
          <PermissionMatrix
            modules={modules}
            permissions={permissions}
            unknown={unknown}
            actorLevel={actorLevel}
            onChange={(moduleKey, level) => setPermissions((current) => ({ ...current, [moduleKey]: level }))}
          />
        </div>
        {serverError ? <p className="text-sm text-red-600">{serverError}</p> : null}
      </div>
    </Modal>
  );
}
