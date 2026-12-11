import { describe, expect, it } from 'vitest';
import { fromCents, sumCents, toCents } from '../src/money/cents.js';
import { emailSchema, idSchema } from '../src/schemas/common.js';

describe('@erp/shared', () => {
  it('валидирует email и uuid', () => {
    expect(emailSchema.parse('  USER@Example.COM ')).toBe('user@example.com');
    expect(idSchema.safeParse('nope').success).toBe(false);
  });

  it('считает деньги в целых копейках', () => {
    expect(fromCents(sumCents([toCents(0.1), toCents(0.2)]))).toBe(0.3);
  });
});
