import { describe, expect, it } from 'vitest';
import { auditQuerySchema } from '../../src/schemas/audit.js';

describe('auditQuerySchema', () => {
  it('приводит строки к датам и числам', () => {
    const query = auditQuerySchema.parse({
      from: '2026-12-01T00:00:00.000Z',
      to: '2026-12-31T23:59:59.000Z',
      page: '2',
      pageSize: '25',
    });
    expect(query.from).toEqual(new Date('2026-12-01T00:00:00.000Z'));
    expect(query.page).toBe(2);
    expect(query.pageSize).toBe(25);
  });

  it('подставляет пагинацию по умолчанию', () => {
    expect(auditQuerySchema.parse({})).toMatchObject({ page: 1, pageSize: 50 });
  });

  it('отвергает неверный интервал, дату и лишние параметры', () => {
    expect(
      auditQuerySchema.safeParse({ from: '2026-12-31T00:00:00.000Z', to: '2026-12-01T00:00:00.000Z' }).success,
    ).toBe(false);
    expect(auditQuerySchema.safeParse({ from: 'not-a-date' }).success).toBe(false);
    expect(auditQuerySchema.safeParse({ isAdmin: 'true' }).success).toBe(false);
  });
});
