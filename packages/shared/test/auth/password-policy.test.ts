import { describe, expect, it } from 'vitest';
import { passwordSchema } from '../../src/auth/password-policy.js';

function messages(value: string): string[] {
  const result = passwordSchema.safeParse(value);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
}

describe('passwordSchema', () => {
  it('принимает пароль из 10 символов со всеми классами', () => {
    expect(passwordSchema.safeParse('Abcdefgh1!').success).toBe(true);
  });

  it('отвергает 9 символов и принимает 10', () => {
    expect(messages('Abcdefg1!')).toHaveLength(1);
    expect(messages('Abcdefgh1!')).toEqual([]);
  });

  it('возвращает сразу все нарушения', () => {
    const issues = messages('abcdefghij');
    expect(issues).toHaveLength(3);
    expect(issues.join(' ')).toMatch(/заглавн/i);
    expect(issues.join(' ')).toMatch(/цифр/i);
    expect(issues.join(' ')).toMatch(/специальн/i);
  });

  it('требует цифру и спецсимвол вместе', () => {
    expect(messages('Abcdefghij')).toHaveLength(2);
  });

  it('считает заглавные и цифры в Unicode', () => {
    expect(passwordSchema.safeParse('Пароль12345!').success).toBe(true);
  });

  it('не принимает пустую строку и не-строку', () => {
    expect(passwordSchema.safeParse('').success).toBe(false);
    expect(passwordSchema.safeParse(1234567890).success).toBe(false);
  });
});
