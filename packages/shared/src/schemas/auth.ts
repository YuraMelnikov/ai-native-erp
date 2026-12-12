import { z } from 'zod';
import { passwordSchema } from '../auth/password-policy.js';

export const loginValueSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'Логин должен быть не короче 3 символов')
  .max(50, 'Логин должен быть не длиннее 50 символов')
  .regex(/^[\p{Ll}\p{Nd}._-]+$/u, 'В логине допустимы строчные буквы, цифры, точка, дефис и подчёркивание');

export const loginSchema = z
  .object({
    login: loginValueSchema,
    // Политику пароля при входе не применяем: старый пароль может ей не соответствовать.
    password: z.string().min(1, 'Введите пароль'),
    remember: z.boolean().optional(),
  })
  .strict();

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Введите текущий пароль'),
    newPassword: passwordSchema,
  })
  .strict();
