import { z } from 'zod';
import { idSchema } from './common.js';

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
