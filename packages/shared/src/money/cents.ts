// Деньги — целые копейки/базисные пункты, не float (AGENTS.md §4.4).
export type Cents = number;

const CENTS_PATTERN = /^([+-]?)(\d+)(?:[.,](\d{1,2}))?$/;

/** Разбирает десятичную строку («1234.56», «1234,5») в целые копейки, без float. */
export function parseCents(value: string): Cents {
  const match = CENTS_PATTERN.exec(value.trim());
  if (!match) throw new Error(`Неверная денежная сумма: «${value}»`);

  const whole = match[2] ?? '';
  const fraction = (match[3] ?? '').padEnd(2, '0');
  const cents = BigInt(whole) * 100n + BigInt(fraction);
  if (cents > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error(`Сумма слишком велика: «${value}»`);

  const result = Number(cents);
  return match[1] === '-' && result !== 0 ? -result : result;
}

/** Форматирует целые копейки в десятичную строку с двумя знаками. */
export function formatCents(cents: Cents): string {
  assertCents(cents);
  const value = BigInt(cents);
  const absolute = value < 0n ? -value : value;
  return `${value < 0n ? '-' : ''}${absolute / 100n}.${String(absolute % 100n).padStart(2, '0')}`;
}

export function sumCents(values: readonly Cents[]): Cents {
  let sum = 0;
  for (const value of values) {
    assertCents(value);
    sum += value;
    if (!Number.isSafeInteger(sum)) throw new Error('Сумма в копейках выходит за безопасный диапазон');
  }
  return sum;
}

function assertCents(value: Cents): void {
  if (!Number.isSafeInteger(value)) throw new Error(`Копейки должны быть целым числом, получено: ${value}`);
}
