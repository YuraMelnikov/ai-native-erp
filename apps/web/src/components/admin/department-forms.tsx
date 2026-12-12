'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { departmentCreateSchema, departmentUpdateSchema } from '@erp/shared';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Modal } from '@/components/modal';
import { Alert, Banner, Button, Input, Label } from '@/components/ui';
import { api } from '@/lib/api';
import { allMessages, useServerErrors } from '@/lib/form-errors';
import type { DepartmentView } from '@/lib/types';
import {
  FieldMessages,
  departmentFormSchema,
  type DepartmentFormValues,
} from './department-form-shared';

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
  const form = useForm<DepartmentFormValues>({
    resolver: zodResolver(departmentFormSchema),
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
          <Input id="department-name" autoFocus {...form.register('name')} aria-invalid={Boolean(errors.name)} />
          <FieldMessages messages={allMessages(errors.name)} />
        </div>
        <div>
          <Label htmlFor="department-external-id">Внешний идентификатор (необязательно)</Label>
          <Input
            id="department-external-id"
            {...form.register('externalId')}
            aria-invalid={Boolean(errors.externalId)}
          />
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
  const form = useForm<DepartmentFormValues>({
    resolver: zodResolver(departmentFormSchema),
    criteriaMode: 'all',
    defaultValues: { name: department.name, externalId: department.externalId ?? '' },
  });
  const server = useServerErrors(form, ['name', 'externalId']);

  const update = useMutation({
    mutationFn: (values: DepartmentFormValues) => {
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
          <Input
            id="edit-department-name"
            autoFocus
            {...form.register('name')}
            aria-invalid={Boolean(errors.name)}
          />
          <FieldMessages messages={allMessages(errors.name)} />
        </div>
        <div>
          <Label htmlFor="edit-department-external-id">Внешний идентификатор</Label>
          <Input
            id="edit-department-external-id"
            {...form.register('externalId')}
            aria-invalid={Boolean(errors.externalId)}
          />
          <FieldMessages messages={allMessages(errors.externalId)} />
          <p className="mt-1 text-xs text-muted-foreground">Для будущей синхронизации с 1С.</p>
        </div>
      </div>
    </Modal>
  );
}
