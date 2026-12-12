import { z } from 'zod';
import { idSchema } from './common.js';

/** Сущности и действия журнала — один реестр для фильтра, подписей и отображения строк. */
export const AUDIT_ENTITIES = ['user', 'role', 'department'] as const;
export type AuditEntity = (typeof AUDIT_ENTITIES)[number];

export const AUDIT_ENTITY_TITLES: Record<AuditEntity, string> = {
  user: 'Пользователь',
  role: 'Роль',
  department: 'Подразделение',
};

export const AUDIT_ACTIONS = ['create', 'update', 'reset_password', 'change_password', 'revoke_sessions'] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export const AUDIT_ACTION_TITLES: Record<AuditAction, string> = {
  create: 'Создание',
  update: 'Изменение',
  reset_password: 'Сброс пароля',
  change_password: 'Смена пароля',
  revoke_sessions: 'Завершение сессий',
};

export const auditQuerySchema = z
  .object({
    entity: z.string().trim().min(1).max(50).optional(),
    actorId: idSchema.optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict()
  .refine((query) => !query.from || !query.to || query.from <= query.to, {
    message: '«С» не может быть позже «По»',
    path: ['from'],
  });
