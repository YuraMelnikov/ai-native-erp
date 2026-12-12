import { describe, expect, it } from 'vitest';
import { formatCents, parseCents, sumCents, type Cents } from '../../src/money/cents.js';

describe('деньги в целых копейках', () => {
  it('складывает 0.1 и 0.2 без float-дрейфа', () => {
    const total: Cents = sumCents([parseCents('0.1'), parseCents('0.2')]);
    expect(total).toBe(30);
    expect(formatCents(total)).toBe('0.30');
  });

  it('разбирает целые и дробные суммы, точку и запятую', () => {
    expect(parseCents('1234.56')).toBe(123456);
    expect(parseCents('1234,5')).toBe(123450);
    expect(parseCents('0')).toBe(0);
    expect(parseCents('0.05')).toBe(5);
    expect(parseCents('-1.5')).toBe(-150);
    expect(parseCents(' 7.00 ')).toBe(700);
  });

  it('форматирует копейки обратно в строку', () => {
    expect(formatCents(0)).toBe('0.00');
    expect(formatCents(5)).toBe('0.05');
    expect(formatCents(123456)).toBe('1234.56');
    expect(formatCents(-150)).toBe('-1.50');
    expect(formatCents(parseCents('999999999.99'))).toBe('999999999.99');
  });

  it('отбивает float-валюту, лишние знаки и нецелые копейки', () => {
    expect(() => parseCents('1.234')).toThrow(/Неверная денежная сумма/);
    expect(() => parseCents('1 000')).toThrow(/Неверная денежная сумма/);
    expect(() => parseCents('abc')).toThrow(/Неверная денежная сумма/);
    expect(() => parseCents('')).toThrow(/Неверная денежная сумма/);
    expect(() => sumCents([10, 0.5])).toThrow(/целым числом/);
    expect(() => formatCents(0.5)).toThrow(/целым числом/);
  });

  it('отбивает переполнение безопасного диапазона', () => {
    expect(() => parseCents('99999999999999999.99')).toThrow(/слишком велика/);
    expect(() => sumCents([Number.MAX_SAFE_INTEGER, 1])).toThrow(/безопасный диапазон/);
  });
});
