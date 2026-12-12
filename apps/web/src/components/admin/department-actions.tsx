'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { wouldCreateCycle } from '@erp/shared';
import { useState } from 'react';
import { toast } from 'sonner';
import { Modal } from '@/components/modal';
import { Alert, Button, Label, Select } from '@/components/ui';
import { api } from '@/lib/api';
import type { DepartmentView } from '@/lib/types';
import { errorText } from './department-form-shared';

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
