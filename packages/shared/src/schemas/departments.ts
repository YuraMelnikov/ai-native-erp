import { z } from 'zod';
import { externalIdSchema, hasAtLeastOneField, idSchema } from './common.js';

export const departmentCreateSchema = z
  .object({
    name: z.string().trim().min(1, 'Укажите название').max(200),
    parentId: idSchema.nullable().optional(),
    externalId: externalIdSchema.optional(),
  })
  .strict();

export const departmentUpdateSchema = z
  .object({
    name: z.string().trim().min(1, 'Укажите название').max(200).optional(),
    parentId: idSchema.nullable().optional(),
    externalId: externalIdSchema.optional(),
    archived: z.boolean().optional(),
  })
  .strict()
  .refine(hasAtLeastOneField, 'Нужно хотя бы одно поле');
