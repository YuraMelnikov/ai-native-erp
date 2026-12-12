import { describe, expect, it } from 'vitest';
import { deviceLabel, formatDate, formatDateTime } from '../src/lib/format.js';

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

  it('deviceLabel разбирает userAgent в короткое имя', () => {
    expect(deviceLabel(null)).toBe('Неизвестное устройство');
    expect(
      deviceLabel('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1'),
    ).toBe('iPad · Safari');
    expect(deviceLabel('Mozilla/5.0 (X11; Linux x86_64) Chrome/120.0 Safari/537.36')).toBe('Linux · Chrome');
  });
});
