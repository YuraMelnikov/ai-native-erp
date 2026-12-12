import { hash, parseOptions, verify } from '@node-rs/argon2';
import type { Algorithm, Version } from '@node-rs/argon2';
import { randomInt } from 'node:crypto';

export const ARGON2_MEMORY_COST = 65536;
export const ARGON2_TIME_COST = 3;
export const ARGON2_PARALLELISM = 1;

// @node-rs/argon2 объявляет const enum, а isolatedModules запрещает читать их как значения.
const ARGON2ID = 2 as Algorithm;
const VERSION_0X13 = 1 as Version;

const ARGON2_OUTPUT_LEN = 32;
const ARGON2_OPTIONS = {
  algorithm: ARGON2ID,
  memoryCost: ARGON2_MEMORY_COST,
  timeCost: ARGON2_TIME_COST,
  parallelism: ARGON2_PARALLELISM,
  outputLen: ARGON2_OUTPUT_LEN,
} as const;

// Хеш заведомо неизвестного пароля: для несуществующего логина тратим столько же
// времени, сколько на реального пользователя (защита от перебора логинов).
const DUMMY_HASH = '$argon2id$v=19$m=65536,t=3,p=1$kBORr+i75a+FqSF1ErZnDw$IPU3wv/+f5jQk13Sl+cbzI8Nased3Iohh3Z2TRsyX0c';

export async function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2_OPTIONS);
}

export async function verifyPassword(hashed: string, password: string): Promise<boolean> {
  try {
    return await verify(hashed, password);
  } catch {
    // Испорченный хеш в БД не должен превращаться в 500 и не должен пускать внутрь.
    return false;
  }
}

/** Параметры ослабли относительно текущей политики — пересчитать при следующем входе. */
export function needsRehash(hashed: string): boolean {
  try {
    const parsed = parseOptions(hashed);
    return (
      parsed.algorithm !== ARGON2ID ||
      parsed.version !== VERSION_0X13 ||
      parsed.memoryCost !== ARGON2_MEMORY_COST ||
      parsed.timeCost !== ARGON2_TIME_COST ||
      parsed.parallelism !== ARGON2_PARALLELISM ||
      parsed.outputLen !== ARGON2_OUTPUT_LEN
    );
  } catch {
    return true;
  }
}

export async function verifyDummy(password: string): Promise<boolean> {
  return verifyPassword(DUMMY_HASH, password);
}

const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWER = 'abcdefghijkmnopqrstuvwxyz';
const DIGITS = '23456789';
const SPECIAL = '!@#$%^&*_-+=?';
const ALL = UPPER + LOWER + DIGITS + SPECIAL;
export const TEMP_PASSWORD_LENGTH = 16;

function pick(chars: string): string {
  return chars[randomInt(chars.length)] as string;
}

/** Временный пароль проходит `passwordSchema`: 16 символов, все классы, без похожих букв. */
export function generateTempPassword(): string {
  const chars = [pick(UPPER), pick(LOWER), pick(DIGITS), pick(SPECIAL)];
  while (chars.length < TEMP_PASSWORD_LENGTH) chars.push(pick(ALL));

  for (let index = chars.length - 1; index > 0; index -= 1) {
    const swapWith = randomInt(index + 1);
    [chars[index], chars[swapWith]] = [chars[swapWith] as string, chars[index] as string];
  }

  return chars.join('');
}
