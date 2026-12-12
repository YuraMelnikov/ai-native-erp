import type { Prisma } from './generated/prisma/client.js';

export type AuditClient = Pick<Prisma.TransactionClient, 'auditEvent'>;

export interface AuditInput {
  readonly actorId: string;
  readonly action: string;
  readonly entity: string;
  readonly entityId: string;
  readonly before?: unknown;
  readonly after?: unknown;
}

const SENSITIVE_KEY = /password|token|cookie|authorization|secret/i;

function stripSensitive(value: unknown, depth: number): unknown {
  if (depth > 10 || value === null || typeof value !== 'object') return value;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map((item) => stripSensitive(item, depth + 1));

  const result: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (SENSITIVE_KEY.test(key)) continue;
    result[key] = stripSensitive(item, depth + 1);
  }
  return result;
}

/** JSON для аудита без паролей, хешей и токенов; даты — ISO-строкой. */
export function sanitizeAuditPayload(value: unknown): Prisma.InputJsonValue | undefined {
  if (value === undefined) return undefined;
  const stripped = stripSensitive(value, 0);
  if (stripped === null || stripped === undefined) return undefined;

  const json = JSON.stringify(stripped);
  if (json === undefined) return undefined;
  return JSON.parse(json) as Prisma.InputJsonValue;
}

/** Пишет событие тем же клиентом/транзакцией, что и само изменение. */
export async function audit(client: AuditClient, input: AuditInput): Promise<void> {
  await client.auditEvent.create({
    data: {
      actorId: input.actorId,
      action: input.action,
      entity: input.entity,
      entityId: input.entityId,
      before: sanitizeAuditPayload(input.before),
      after: sanitizeAuditPayload(input.after),
    },
  });
}
