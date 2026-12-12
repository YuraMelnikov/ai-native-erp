import { describe, expect, it } from 'vitest';
import { changePasswordSchema, loginSchema } from '../../src/schemas/auth.js';

describe('loginSchema', () => {
  it('нормализует логин: trim и нижний регистр', () => {
    const parsed = loginSchema.parse({ login: '  USER.Name ', password: 'secret' });
    expect(parsed.login).toBe('user.name');
  });

  it('принимает «Запомнить это устройство»', () => {
    expect(loginSchema.parse({ login: 'user', password: 'secret', remember: true }).remember).toBe(true);
    expect(loginSchema.safeParse({ login: 'user', password: 'secret', remember: 'yes' }).success).toBe(false);
  });

  it('отвергает лишние поля и логин с пробелом внутри', () => {
    expect(loginSchema.safeParse({ login: 'user', password: 'secret', isAdmin: true }).success).toBe(false);
    expect(loginSchema.safeParse({ login: 'user name', password: 'secret' }).success).toBe(false);
  });

  it('требует логин и пароль', () => {
    expect(loginSchema.safeParse({ login: 'user' }).success).toBe(false);
    expect(loginSchema.safeParse({ password: 'secret' }).success).toBe(false);
  });
});

describe('changePasswordSchema', () => {
  it('применяет политику пароля ко всем нарушениям сразу', () => {
    const result = changePasswordSchema.safeParse({ currentPassword: 'old', newPassword: 'weak' });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.issues.length).toBeGreaterThanOrEqual(3);
    expect(result.error.issues.every((issue) => issue.path[0] === 'newPassword')).toBe(true);
  });

  it('принимает сильный новый пароль', () => {
    expect(changePasswordSchema.safeParse({ currentPassword: 'OldPass1!', newPassword: 'NewPass12!' }).success).toBe(
      true,
    );
  });

  it('отвергает лишнее поле', () => {
    expect(
      changePasswordSchema.safeParse({ currentPassword: 'OldPass1!', newPassword: 'NewPass12!', userId: 'x' }).success,
    ).toBe(false);
  });
});
