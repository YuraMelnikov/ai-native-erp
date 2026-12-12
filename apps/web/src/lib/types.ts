import type { AccessLevel, ModuleKey } from '@erp/shared';

export interface ModuleAccess {
  key: ModuleKey;
  title: string;
  level: AccessLevel;
}

export interface MeUser {
  id: string;
  login: string;
  fullName: string;
  mustChangePassword: boolean;
  allDepartments: boolean;
  departmentIds: string[];
}

export interface MeResponse {
  user: MeUser;
  modules: ModuleAccess[];
}

export interface Permit {
  allowed: boolean;
  reason: string | null;
}

export interface ApiIssue {
  path: string;
  message: string;
}

export interface DepartmentView {
  id: string;
  name: string;
  parentId: string | null;
  externalId: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DepartmentsResponse {
  departments: DepartmentView[];
}

export interface ModuleDefinition {
  key: string;
  title: string;
}

export interface ModulesResponse {
  modules: ModuleDefinition[];
}

export interface RolePermissionView {
  moduleKey: string;
  level: AccessLevel;
  unknown: boolean;
}

export interface RoleView {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  permissions: RolePermissionView[];
  actions: { edit: Permit; deactivate: Permit };
  createdAt: string;
  updatedAt: string;
}

export interface RolesResponse {
  roles: RoleView[];
}

export interface UserActions {
  create: Permit;
  editProfile: Permit;
  editRoles: Permit;
  editDepartments: Permit;
  setAllDepartments: Permit;
  resetPassword: Permit;
  activate: Permit;
  deactivate: Permit;
  revokeSessions: Permit;
}

export interface UserView {
  id: string;
  login: string;
  fullName: string;
  isActive: boolean;
  mustChangePassword: boolean;
  allDepartments: boolean;
  externalId: string | null;
  roleIds: string[];
  roles: Array<{ id: string; name: string; isActive: boolean }>;
  departmentIds: string[];
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  actions: UserActions;
}

export interface UsersResponse {
  users: UserView[];
  total: number;
}

export interface UserSession {
  id: string;
  userAgent: string | null;
  remember: boolean;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
}

export interface AuditEventView {
  id: string;
  actor: { id: string; login: string; fullName: string };
  action: string;
  entity: string;
  entityId: string;
  before: unknown;
  after: unknown;
  createdAt: string;
}

export interface AuditResponse {
  events: AuditEventView[];
  total: number;
}
