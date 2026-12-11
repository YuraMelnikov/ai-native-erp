import { z } from 'zod';

export const idSchema = z.string().uuid();
export const emailSchema = z.string().trim().toLowerCase().email();
