// Деньги — целые копейки/базисные пункты, не float (AGENTS.md §4.4).
export type Cents = number;

export function toCents(amount: number): Cents {
  return Math.round(amount * 100);
}

export function fromCents(cents: Cents): number {
  return cents / 100;
}

export function sumCents(values: readonly Cents[]): Cents {
  return values.reduce((sum, value) => sum + value, 0);
}
