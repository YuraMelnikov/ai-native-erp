import type { auditQuerySchema } from '@erp/shared';
import type { z } from 'zod';
import type { Db } from '../db.js';
import type { Prisma } from '../generated/prisma/client.js';

type Query = z.infer<typeof auditQuerySchema>;

export interface AuditEventView {
  readonly id: string;
  readonly actor: { id: string; login: string; fullName: string };
  readonly action: string;
  readonly entity: string;
  readonly entityId: string;
  readonly before: unknown;
  readonly after: unknown;
  readonly createdAt: string;
}

export interface AuditListResult {
  readonly events: AuditEventView[];
  readonly total: number;
}

export async function listAuditEvents(db: Db, query: Query): Promise<AuditListResult> {
  const where: Prisma.AuditEventWhereInput = {};
  if (query.entity) where.entity = query.entity;
  if (query.actorId) where.actorId = query.actorId;
  if (query.from || query.to) {
    where.createdAt = {
      ...(query.from ? { gte: query.from } : {}),
      ...(query.to ? { lte: query.to } : {}),
    };
  }

  const [events, total] = await Promise.all([
    db.auditEvent.findMany({
      where,
      include: { actor: { select: { id: true, login: true, fullName: true } } },
      orderBy: { createdAt: 'desc' },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    db.auditEvent.count({ where }),
  ]);

  return {
    events: events.map((event) => ({
      id: event.id,
      actor: event.actor,
      action: event.action,
      entity: event.entity,
      entityId: event.entityId,
      before: event.before,
      after: event.after,
      createdAt: event.createdAt.toISOString(),
    })),
    total,
  };
}
