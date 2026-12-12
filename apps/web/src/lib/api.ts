import type { ApiIssue, MeResponse } from './types';

export class ApiError extends Error {
  override readonly name = 'ApiError';

  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly issues: ApiIssue[] = [],
  ) {
    super(message);
  }

  issueFor(path: string): string | undefined {
    return this.issues.find((issue) => issue.path === path)?.message;
  }
}

export interface LoginPayload {
  login: string;
  password: string;
  remember?: boolean;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const response = await fetch(`/api${path}`, {
    method,
    credentials: 'same-origin',
    cache: 'no-store',
    headers: {
      ...(method === 'GET' ? {} : { 'X-Requested-With': 'XMLHttpRequest' }),
      ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  if (response.status === 204) return undefined as T;

  const payload = (await response.json().catch(() => null)) as
    | { code?: string; message?: string; issues?: ApiIssue[] }
    | null;

  if (!response.ok) {
    throw new ApiError(
      response.status,
      payload?.code ?? 'request_failed',
      payload?.message ?? 'Сервер вернул ошибку',
      payload?.issues ?? [],
    );
  }

  return payload as T;
}

export const api = {
  me: () => request<MeResponse>('/auth/me'),
  login: (body: LoginPayload) => request<MeResponse>('/auth/login', { method: 'POST', body }),
  logout: () => request<void>('/auth/logout', { method: 'POST' }),
  changePassword: (body: ChangePasswordPayload) => request<void>('/auth/change-password', { method: 'POST', body }),
};
