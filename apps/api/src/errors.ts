import type { FastifyReply } from 'fastify';
import type { ZodError } from 'zod';

export interface ApiIssue {
  readonly path: string;
  readonly message: string;
}

export interface ApiErrorBody {
  readonly code: string;
  readonly message: string;
  readonly issues?: ApiIssue[];
}

/** Ошибка бизнес-правила: код и статус доходят до клиента как есть. */
export class AppError extends Error {
  override readonly name = 'AppError';

  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
    readonly issues?: ApiIssue[],
  ) {
    super(message);
  }
}

/** Все ошибки валидации сразу, единым форматом с API. */
export function validationIssues(error: ZodError): ApiIssue[] {
  return error.issues.map((issue) => ({
    path: issue.path.map((part) => String(part)).join('.'),
    message: issue.message,
  }));
}

export function sendError(
  reply: FastifyReply,
  status: number,
  code: string,
  message: string,
  issues?: ApiIssue[],
): FastifyReply {
  const body: ApiErrorBody =
    issues && issues.length > 0 ? { code, message, issues } : { code, message };
  return reply.code(status).send(body);
}
