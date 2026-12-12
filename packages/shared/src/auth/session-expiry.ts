export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
export const REMEMBER_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** Срок сессии: 12 часов, с «Запомнить это устройство» — 7 дней. */
export function sessionExpiresAt(now: Date, remember: boolean): Date {
  return new Date(now.getTime() + (remember ? REMEMBER_SESSION_TTL_MS : SESSION_TTL_MS));
}
