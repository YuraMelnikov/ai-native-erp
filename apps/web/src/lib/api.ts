import type { AccessLevel } from '@erp/shared';
import type {
  ApiIssue,
  AuditResponse,
  DepartmentView,
  DepartmentsResponse,
  MeResponse,
  ModulesResponse,
  RoleView,
  RolesResponse,
  UserSession,
  UsersResponse,
  UserView,
} from './types';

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

export interface DepartmentCreatePayload {
  name: string;
  parentId?: string | null;
  externalId?: string | null;
}

export interface DepartmentUpdatePayload {
  name?: string;
  parentId?: string | null;
  externalId?: string | null;
  archived?: boolean;
}

export interface RoleCreatePayload {
  name: string;
  description?: string | null;
  permissions: Record<string, AccessLevel>;
  isActive?: boolean;
}

export interface RoleUpdatePayload {
  name?: string;
  description?: string | null;
  permissions?: Record<string, AccessLevel>;
  isActive?: boolean;
}

export interface UserListQuery {
  search?: string;
  isActive?: boolean;
  roleId?: string;
  departmentId?: string;
  page?: number;
  pageSize?: number;
}

export interface UserCreatePayload {
  login: string;
  fullName: string;
  roleIds: string[];
  departmentIds: string[];
  allDepartments: boolean;
  externalId?: string | null;
}

export interface UserUpdatePayload {
  fullName?: string;
  roleIds?: string[];
  departmentIds?: string[];
  allDepartments?: boolean;
  isActive?: boolean;
  externalId?: string | null;
}

export interface AuditQuery {
  entity?: string;
  actorId?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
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

/** Текст ошибки для показа человеку — из любого исключения. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return 'Неизвестная ошибка';
}

export const api = {
  me: () => request<MeResponse>('/auth/me'),
  login: (body: LoginPayload) => request<MeResponse>('/auth/login', { method: 'POST', body }),
  logout: () => request<void>('/auth/logout', { method: 'POST' }),
  changePassword: (body: ChangePasswordPayload) => request<void>('/auth/change-password', { method: 'POST', body }),
  departments: {
    list: () => request<DepartmentsResponse>('/admin/departments'),
    create: (body: DepartmentCreatePayload) =>
      request<{ department: DepartmentView }>('/admin/departments', { method: 'POST', body }),
    update: (id: string, body: DepartmentUpdatePayload) =>
      request<{ department: DepartmentView }>(`/admin/departments/${id}`, { method: 'PATCH', body }),
  },
  modules: {
    list: () => request<ModulesResponse>('/admin/modules'),
  },
  roles: {
    list: () => request<RolesResponse>('/admin/roles'),
    create: (body: RoleCreatePayload) =>
      request<{ role: RoleView }>('/admin/roles', { method: 'POST', body }),
    update: (id: string, body: RoleUpdatePayload) =>
      request<{ role: RoleView }>(`/admin/roles/${id}`, { method: 'PATCH', body }),
  },
  users: {
    list: (query: UserListQuery) => {
      const params = new URLSearchParams();
      if (query.search) params.set('search', query.search);
      if (query.isActive !== undefined) params.set('isActive', String(query.isActive));
      if (query.roleId) params.set('roleId', query.roleId);
      if (query.departmentId) params.set('departmentId', query.departmentId);
      if (query.page) params.set('page', String(query.page));
      if (query.pageSize) params.set('pageSize', String(query.pageSize));
      const suffix = params.size > 0 ? `?${params.toString()}` : '';
      return request<UsersResponse>(`/admin/users${suffix}`);
    },
    create: (body: UserCreatePayload) => request<{ user: UserView; temporaryPassword: string }>('/admin/users', { method: 'POST', body }),
    update: (id: string, body: UserUpdatePayload) =>
      request<{ user: UserView }>(`/admin/users/${id}`, { method: 'PATCH', body }),
    resetPassword: (id: string) =>
      request<{ temporaryPassword: string }>(`/admin/users/${id}/reset-password`, { method: 'POST' }),
    sessions: (id: string) => request<{ sessions: UserSession[] }>(`/admin/users/${id}/sessions`),
    revokeSessions: (id: string) => request<void>(`/admin/users/${id}/sessions`, { method: 'DELETE' }),
  },
  audit: {
    list: (query: AuditQuery) => {
      const params = new URLSearchParams();
      if (query.entity) params.set('entity', query.entity);
      if (query.actorId) params.set('actorId', query.actorId);
      if (query.from) params.set('from', query.from);
      if (query.to) params.set('to', query.to);
      if (query.page) params.set('page', String(query.page));
      if (query.pageSize) params.set('pageSize', String(query.pageSize));
      const suffix = params.size > 0 ? `?${params.toString()}` : '';
      return request<AuditResponse>(`/admin/audit${suffix}`);
    },
  },
};
