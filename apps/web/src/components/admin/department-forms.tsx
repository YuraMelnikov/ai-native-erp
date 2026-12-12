'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { departmentCreateSchema, departmentUpdateSchema, wouldCreateCycle } from '@erp/shared';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Modal } from '@/components/modal';
import { Button, FieldError, Input, Label, Select } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import type { DepartmentView } from '@/lib/types';

const formSchema = z.object({
  name: z.string().trim().min(1, 'Укажите название').max(200),
  externalId: z.string().trim().max(100),
});

type FormValues = z.infer<typeof formSchema>;

function errorText(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Не удалось сохранить. Повторите попытку.';
}

export function CreateDepartmentModal({
  parentId,
  parentName,
  onClose,
  onSaved,
}: {
  parentId: string | null;
  parentName?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<FormValues>({ resolver: zodResolver(formSchema), defaultValues: { name: '', externalId: '' } });

  const create = useMutation({
    mutationFn: api.departments.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['departments'] });
      toast.success('Подразделение создано');
      onSaved();
    },
    onError: (error: unknown) => {
      setServerError(errorText(error));
      toast.error(errorText(error));
    },
  });

  return (
    <Modal
      open
      title="Новое подразделение"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Отмена
          </Button>
          <Button
            loading={create.isPending}
            onClick={form.handleSubmit((values) => {
              const parsed = departmentCreateSchema.safeParse({
                name: values.name,
                parentId,
                externalId: values.externalId || null,
              });
              if (!parsed.success) {
                for (const issue of parsed.error.issues) {
                  if (issue.path[0] === 'name') form.setError('name', { message: issue.message });
                }
                return;
              }
              setServerError(null);
              create.mutate(parsed.data);
            })}
          >
            Создать
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {parentName ? (
          <p className="rounded-md bg-slate-50 p-2 text-sm text-slate-600">
            Родитель: <span className="font-medium">{parentName}</span>
          </p>
        ) : (
          <p className="rounded-md bg-slate-50 p-2 text-sm text-slate-600">Корневое подразделение</p>
        )}
        <div>
          <Label htmlFor="department-name">Название</Label>
          <Input id="department-name" autoFocus {...form.register('name')} />
          <FieldError message={form.formState.errors.name?.message} />
        </div>
        <div>
          <Label htmlFor="department-external-id">Внешний идентификатор (необязательно)</Label>
          <Input id="department-external-id" {...form.register('externalId')} />
          <p className="mt-1 text-xs text-slate-500">Для будущей синхронизации с 1С.</p>
        </div>
        {serverError ? <p className="text-sm text-red-600">{serverError}</p> : null}
      </div>
    </Modal>
  );
}

export function EditDepartmentModal({
  department,
  onClose,
  onSaved,
}: {
  department: DepartmentView;
  onClose: () => void;
  onSaved: () => void;
}) {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: department.name, externalId: department.externalId ?? '' },
  });

  const update = useMutation({
    mutationFn: (values: FormValues) => {
      const parsed = departmentUpdateSchema.safeParse({
        name: values.name,
        externalId: values.externalId || null,
      });
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? 'Проверьте поля');
      return api.departments.update(department.id, parsed.data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['departments'] });
      toast.success('Подразделение изменено');
      onSaved();
    },
    onError: (error: unknown) => {
      setServerError(errorText(error));
      toast.error(errorText(error));
    },
  });

  return (
    <Modal
      open
      title="Изменить подразделение"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Отмена
          </Button>
          <Button loading={update.isPending} onClick={form.handleSubmit((values) => update.mutate(values))}>
            Сохранить
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <Label htmlFor="edit-department-name">Название</Label>
          <Input id="edit-department-name" autoFocus {...form.register('name')} />
          <FieldError message={form.formState.errors.name?.message} />
        </div>
        <div>
          <Label htmlFor="edit-department-external-id">Внешний идентификатор</Label>
          <Input id="edit-department-external-id" {...form.register('externalId')} />
        </div>
        {serverError ? <p className="text-sm text-red-600">{serverError}</p> : null}
      </div>
    </Modal>
  );
}

export function MoveDepartmentModal({
  department,
  departments,
  onClose,
  onSaved,
}: {
  department: DepartmentView;
  departments: DepartmentView[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const queryClient = useQueryClient();
  const [parentId, setParentId] = useState(department.parentId ?? '');
  const [serverError, setServerError] = useState<string | null>(null);

  const move = useMutation({
    mutationFn: () => api.departments.update(department.id, { parentId: parentId || null }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['departments'] });
      toast.success('Подразделение перенесено');
      onSaved();
    },
    onError: (error: unknown) => {
      setServerError(errorText(error));
      toast.error(errorText(error));
    },
  });

  const options = departments.filter((item) => !wouldCreateCycle(departments, department.id, item.id));

  return (
    <Modal
      open
      title={`Перенести «${department.name}»`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Отмена
          </Button>
          <Button loading={move.isPending} onClick={() => move.mutate()}>
            Перенести
          </Button>
        </>
      }
    >
      <div className="space-y-2">
        <Label htmlFor="move-parent">Новый родитель</Label>
        <Select id="move-parent" value={parentId} onChange={(event) => setParentId(event.target.value)}>
          <option value="">— Корневое подразделение —</option>
          {options.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
              {item.archivedAt ? ' (архив)' : ''}
            </option>
          ))}
        </Select>
        <p className="text-xs text-slate-500">Себя и своих потомков в списке нет: перенос создал бы цикл.</p>
        {serverError ? <p className="text-sm text-red-600">{serverError}</p> : null}
      </div>
    </Modal>
  );
}

export function ArchiveDepartmentModal({
  department,
  archive,
  onClose,
  onSaved,
}: {
  department: DepartmentView;
  archive: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: () => api.departments.update(department.id, { archived: archive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['departments'] });
      toast.success(archive ? 'Подразделение в архиве' : 'Подразделение восстановлено');
      onSaved();
    },
    onError: (error: unknown) => {
      setServerError(errorText(error));
      toast.error(errorText(error));
    },
  });

  return (
    <Modal
      open
      title={archive ? 'Архивировать подразделение?' : 'Восстановить подразделение?'}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Отмена
          </Button>
          <Button
            variant={archive ? 'danger' : 'primary'}
            loading={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {archive ? 'Архивировать' : 'Восстановить'}
          </Button>
        </>
      }
    >
      <p className="text-sm text-slate-700">
        {archive
          ? `«${department.name}» будет скрыто из выбора. Архивировать можно только подразделение без пользователей и активных потомков.`
          : `«${department.name}» снова станет доступно для назначения.`}
      </p>
      {serverError ? <p className="mt-2 text-sm text-red-600">{serverError}</p> : null}
    </Modal>
  );
}
