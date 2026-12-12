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
