import { hash } from '@node-rs/argon2';
import { passwordSchema } from '@erp/shared';
import { describe, expect, it } from 'vitest';
import {
  generateTempPassword,
  hashPassword,
  needsRehash,
  verifyDummy,
  verifyPassword,
} from '../../src/auth/password.js';

const PASSWORD = 'StrongPass1!';

describe('hashPassword', () => {
  it('хеширует argon2id с параметрами 64 МБ / 3 прохода / 1 поток', async () => {
    const hashed = await hashPassword(PASSWORD);
    expect(hashed.startsWith('$argon2id$')).toBe(true);
    expect(hashed).toMatch(/m=65536,t=3,p=1/);
    expect(await verifyPassword(hashed, PASSWORD)).toBe(true);
    expect(await verifyPassword(hashed, 'WrongPass1!')).toBe(false);
  });

  it('солит одинаковые пароли по-разному', async () => {
    const [first, second] = await Promise.all([hashPassword(PASSWORD), hashPassword(PASSWORD)]);
    expect(first).not.toBe(second);
  });

  it('не падает на испорченном хеше', async () => {
    expect(await verifyPassword('not-a-hash', PASSWORD)).toBe(false);
  });
});

describe('needsRehash', () => {
  it('не требует пересчёта для текущих параметров', async () => {
    expect(needsRehash(await hashPassword(PASSWORD))).toBe(false);
  });

  it('требует пересчёта при слабых параметрах', async () => {
    const weak = await hash(PASSWORD, {
      memoryCost: 8192,
      timeCost: 1,
      parallelism: 1,
    });
    expect(needsRehash(weak)).toBe(true);
  });

  it('требует пересчёта для другого алгоритма и мусора', () => {
    expect(needsRehash('$argon2i$v=19$m=65536,t=3,p=1$c2FsdA$aGFzaA')).toBe(true);
    expect(needsRehash('not-a-hash')).toBe(true);
  });
});

describe('verifyDummy', () => {
  it('считает хеш и всегда возвращает false', async () => {
    expect(await verifyDummy(PASSWORD)).toBe(false);
    expect(await verifyDummy('другой-пароль')).toBe(false);
  });
});

describe('generateTempPassword', () => {
  it('проходит политику пароля и содержит все классы символов', () => {
    for (let index = 0; index < 20; index += 1) {
      const password = generateTempPassword();
      expect(passwordSchema.safeParse(password).success).toBe(true);
      expect(password).toHaveLength(16);
      expect(password).toMatch(/[A-Z]/);
      expect(password).toMatch(/[a-z]/);
      expect(password).toMatch(/[0-9]/);
      expect(password).toMatch(/[^A-Za-z0-9]/);
    }
  });

  it('не повторяется', () => {
    expect(generateTempPassword()).not.toBe(generateTempPassword());
  });
});
