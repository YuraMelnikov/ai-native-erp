import { describe, expect, it } from 'vitest';
import { emailSchema, idSchema } from '../src/schemas/common.js';

describe('@erp/shared', () => {
  it('валидирует email и uuid', () => {
    expect(emailSchema.parse('  USER@Example.COM ')).toBe('user@example.com');
    expect(idSchema.safeParse('nope').success).toBe(false);
  });
});
