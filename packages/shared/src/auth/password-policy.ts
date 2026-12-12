import { z } from 'zod';

export const PASSWORD_MIN_LENGTH = 10;

const UPPERCASE = /\p{Lu}/u;
const DIGIT = /\p{Nd}/u;
const SPECIAL = /[^\p{L}\p{N}\s]/u;

/**
 * Одна политика для формы и API (AGENTS.md §4.2). Все нарушения возвращаются сразу,
 * чтобы пользователь исправил пароль за один заход.
 */
export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Пароль должен быть не короче ${PASSWORD_MIN_LENGTH} символов`)
  .superRefine((value, ctx) => {
    if (!UPPERCASE.test(value)) {
      ctx.addIssue({ code: 'custom', message: 'Нужна хотя бы одна заглавная буква' });
    }
    if (!DIGIT.test(value)) {
      ctx.addIssue({ code: 'custom', message: 'Нужна хотя бы одна цифра' });
    }
    if (!SPECIAL.test(value)) {
      ctx.addIssue({ code: 'custom', message: 'Нужен хотя бы один специальный символ' });
    }
  });
