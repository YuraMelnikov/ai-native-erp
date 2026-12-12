'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { departmentCreateSchema, departmentUpdateSchema, wouldCreateCycle } from '@erp/shared';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Modal } from '@/components/modal';
import { Alert, Banner, Button, Input, Label, Select } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { allMessages, useServerErrors } from '@/lib/form-errors';
import type { DepartmentView } from '@/lib/types';

const formSchema = z.object({
  name: z.string().trim().min(1, 'Укажите название').max(200),
  externalId: z.string().trim().max(100),
});

type FormValues = z.infer<typeof formSchema>;

function errorText(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Не удалось сохранить. Повторите попытку.';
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
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    criteriaMode: 'all',
    defaultValues: { name: '', externalId: '' },
  });
  const server = useServerErrors(form, ['name', 'externalId']);

  const create = useMutation({
    mutationFn: api.departments.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['departments'] });
      toast.success('Подразделение создано');
      onSaved();
    },
    onError: server.onError,
  });

  const { errors } = form.formState;

  return (
    <Modal
      open
      title="Новое подразделение"
      onClose={() => {
        server.clear();
        onClose();
      }}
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
              server.clear();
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
          <Banner tone="info">
            Родитель: <span className="font-medium">{parentName}</span>
          </Banner>
        ) : (
          <Banner tone="info">Корневое подразделение</Banner>
        )}
        <Alert messages={server.general} />
        <div>
          <Label htmlFor="department-name">Название</Label>
          <Input id="department-name" autoFocus {...form.register('name')} />
          <FieldMessages messages={allMessages(errors.name)} />
        </div>
        <div>
          <Label htmlFor="department-external-id">Внешний идентификатор (необязательно)</Label>
          <Input id="department-external-id" {...form.register('externalId')} />
          <FieldMessages messages={allMessages(errors.externalId)} />
          <p className="mt-1 text-xs text-muted-foreground">Для будущей синхронизации с 1С.</p>
        </div>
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
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    criteriaMode: 'all',
    defaultValues: { name: department.name, externalId: department.externalId ?? '' },
  });
  const server = useServerErrors(form, ['name', 'externalId']);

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
    onError: server.onError,
  });

  const { errors } = form.formState;

  return (
    <Modal
      open
      title="Изменить подразделение"
      onClose={() => {
        server.clear();
        onClose();
      }}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Отмена
          </Button>
          <Button
            loading={update.isPending}
            onClick={form.handleSubmit((values) => {
              server.clear();
              update.mutate(values);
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
          <Label htmlFor="edit-department-name">Название</Label>
          <Input id="edit-department-name" autoFocus {...form.register('name')} />
          <FieldMessages messages={allMessages(errors.name)} />
        </div>
        <div>
          <Label htmlFor="edit-department-external-id">Внешний идентификатор</Label>
          <Input id="edit-department-external-id" {...form.register('externalId')} />
          <FieldMessages messages={allMessages(errors.externalId)} />
          <p className="mt-1 text-xs text-muted-foreground">Для будущей синхронизации с 1С.</p>
        </div>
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
  const [general, setGeneral] = useState<string[]>([]);

  const move = useMutation({
    mutationFn: () => api.departments.update(department.id, { parentId: parentId || null }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['departments'] });
      toast.success('Подразделение перенесено');
      onSaved();
    },
    onError: (error: unknown) => setGeneral([errorText(error)]),
  });

  const options = departments.filter((item) => !wouldCreateCycle(departments, department.id, item.id));

  return (
    <Modal
      open
      title={`Перенести «${department.name}»`}
      onClose={() => {
        setGeneral([]);
        onClose();
      }}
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
        <Alert messages={general} />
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
        <p className="text-xs text-muted-foreground">
          Себя и своих потомков в списке нет: перенос создал бы цикл.
        </p>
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
  const [general, setGeneral] = useState<string[]>([]);
  const mutation = useMutation({
    mutationFn: () => api.departments.update(department.id, { archived: archive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['departments'] });
      toast.success(archive ? 'Подразделение в архиве' : 'Подразделение восстановлено');
      onSaved();
    },
    onError: (error: unknown) => setGeneral([errorText(error)]),
  });

  return (
    <Modal
      open
      title={archive ? 'Архивировать подразделение?' : 'Восстановить подразделение?'}
      onClose={() => {
        setGeneral([]);
        onClose();
      }}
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
      <p className="text-sm text-foreground-soft">
        {archive
          ? `«${department.name}» будет скрыто из выбора. Архивировать можно только подразделение без пользователей и активных потомков.`
          : `«${department.name}» снова станет доступно для назначения.`}
      </p>
      <Alert messages={general} className="mt-2" />
    </Modal>
  );
}
