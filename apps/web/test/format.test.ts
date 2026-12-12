import { describe, expect, it } from 'vitest';
import { formatDate, formatDateTime } from '../src/lib/format.js';

describe('форматирование дат', () => {
  it('не падает на пустых и испорченных значениях', () => {
    expect(formatDateTime(null)).toBe('—');
    expect(formatDateTime('not-a-date')).toBe('—');
    expect(formatDate(undefined)).toBe('—');
  });

  it('форматирует ISO-дату', () => {
    const value = '2026-12-12T12:30:00.000Z';
    expect(formatDateTime(value)).toContain('2026');
    expect(formatDate(value)).toContain('2026');
  });
});
