import { z } from 'zod';
import { loginValueSchema } from './auth.js';
import { externalIdSchema, hasAtLeastOneField, idSchema } from './common.js';

const idListSchema = z
  .array(idSchema)
  .max(50)
  .refine((ids) => new Set(ids).size === ids.length, 'Идентификаторы не должны повторяться');

export const userCreateSchema = z
  .object({
    login: loginValueSchema,
    fullName: z.string().trim().min(1, 'Укажите ФИО').max(200),
    roleIds: idListSchema.default([]),
    departmentIds: idListSchema.default([]),
    allDepartments: z.boolean().default(false),
    externalId: externalIdSchema.optional(),
  })
  .strict();

export const userUpdateSchema = z
  .object({
    fullName: z.string().trim().min(1, 'Укажите ФИО').max(200).optional(),
    roleIds: idListSchema.optional(),
    departmentIds: idListSchema.optional(),
    allDepartments: z.boolean().optional(),
    isActive: z.boolean().optional(),
    externalId: externalIdSchema.optional(),
  })
  .strict()
  .refine(hasAtLeastOneField, 'Нужно хотя бы одно поле');

export const userListQuerySchema = z
  .object({
    search: z.string().trim().max(100).optional(),
    isActive: z
      .enum(['true', 'false'])
      .transform((value) => value === 'true')
      .optional(),
    roleId: idSchema.optional(),
    departmentId: idSchema.optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(25),
  })
  .strict();
