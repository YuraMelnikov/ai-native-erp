import { z } from 'zod';
import { accessLevelSchema } from '../access/levels.js';
import { moduleKeySchema } from '../access/modules.js';
import { hasAtLeastOneField } from './common.js';

/** Частичная матрица «модуль → уровень»; ключи вне реестра отвергаются. */
export const permissionMatrixSchema = z.partialRecord(moduleKeySchema, accessLevelSchema);

export const roleCreateSchema = z
  .object({
    name: z.string().trim().min(1, 'Укажите название').max(100),
    description: z.string().trim().max(500).nullable().optional(),
    permissions: permissionMatrixSchema.default({}),
    isActive: z.boolean().default(true),
  })
  .strict();

export const roleUpdateSchema = z
  .object({
    name: z.string().trim().min(1, 'Укажите название').max(100).optional(),
    description: z.string().trim().max(500).nullable().optional(),
    permissions: permissionMatrixSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine(hasAtLeastOneField, 'Нужно хотя бы одно поле');
