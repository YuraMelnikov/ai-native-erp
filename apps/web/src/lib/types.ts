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
