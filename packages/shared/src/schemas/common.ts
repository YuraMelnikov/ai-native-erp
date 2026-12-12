import { z } from 'zod';

export const idSchema = z.string().uuid();
export const emailSchema = z.string().trim().toLowerCase().email();
export const externalIdSchema = z.string().trim().min(1).max(100).nullable();

/** PATCH-запрос должен менять хотя бы одно поле. */
export function hasAtLeastOneField(value: object): boolean {
  return Object.keys(value).length > 0;
}
