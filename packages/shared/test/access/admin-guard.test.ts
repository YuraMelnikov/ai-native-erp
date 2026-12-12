import { describe, expect, it } from 'vitest';
import {
  checkAdminGuard,
  type AdminGuardChange,
  type GuardRole,
  type GuardState,
  type GuardUser,
} from '../../src/access/admin-guard.js';

const ADMIN_FULL: GuardRole = {
  id: 'admin-role',
  isActive: true,
  permissions: [{ moduleKey: 'admin', level: 'full' }],
};
const SECOND_ADMIN_FULL: GuardRole = {
  id: 'second-admin-role',
  isActive: true,
  permissions: [{ moduleKey: 'admin', level: 'full' }],
};
const VIEWER: GuardRole = {
  id: 'viewer-role',
  isActive: true,
  permissions: [{ moduleKey: 'admin', level: 'view' }],
};

function makeState(input: { users?: GuardUser[]; roles?: GuardRole[]; actorId?: string } = {}): GuardState {
  return {
    actorId: input.actorId ?? 'actor',
    roles: input.roles ?? [ADMIN_FULL, VIEWER],
    users: input.users ?? [
      { id: 'actor', isActive: true, roleIds: ['admin-role'] },
      { id: 'other', isActive: true, roleIds: ['admin-role'] },
      { id: 'viewer', isActive: true, roleIds: ['viewer-role'] },
    ],
  };
}

function codes(state: GuardState, change: AdminGuardChange): string[] {
  return checkAdminGuard(state, change).map((issue) => issue.code);
}

describe('checkAdminGuard', () => {
  it('пропускает безопасные изменения', () => {
    expect(codes(makeState(), { kind: 'user', userId: 'other', roleIds: ['viewer-role'] })).toEqual([]);
    expect(codes(makeState(), { kind: 'user', userId: 'other', isActive: false })).toEqual([]);
  });

  it('запрещает деактивировать себя', () => {
    expect(codes(makeState(), { kind: 'user', userId: 'actor', isActive: false })).toContain('self_deactivate');
  });

  it('запрещает снять с себя admin: full', () => {
    expect(codes(makeState(), { kind: 'user', userId: 'actor', roleIds: ['viewer-role'] })).toContain(
      'self_remove_admin',
    );
  });

  it('разрешает сменить свою роль, если admin: full остаётся', () => {
    const state = makeState({
      roles: [ADMIN_FULL, SECOND_ADMIN_FULL, VIEWER],
      users: [{ id: 'actor', isActive: true, roleIds: ['admin-role', 'second-admin-role'] }],
    });
    expect(codes(state, { kind: 'user', userId: 'actor', roleIds: ['second-admin-role'] })).toEqual([]);
  });

  it('запрещает деактивировать последнего админа', () => {
    const state = makeState({
      users: [
        { id: 'actor', isActive: true, roleIds: ['viewer-role'] },
        { id: 'other', isActive: true, roleIds: ['admin-role'] },
      ],
    });
    expect(codes(state, { kind: 'user', userId: 'other', isActive: false })).toContain('last_admin_user');
  });

  it('запрещает деактивировать последнюю роль с admin: full', () => {
    const state = makeState({ users: [], roles: [ADMIN_FULL] });
    expect(codes(state, { kind: 'role', roleId: 'admin-role', isActive: false })).toContain('last_admin_role');
  });

  it('запрещает снять admin: full с последней роли', () => {
    const state = makeState({ users: [], roles: [ADMIN_FULL] });
    const change: AdminGuardChange = {
      kind: 'role',
      roleId: 'admin-role',
      permissions: [{ moduleKey: 'admin', level: 'view' }],
    };
    expect(codes(state, change)).toContain('last_admin_role');
  });

  it('разрешает ослабить роль, если есть другая с admin: full', () => {
    const state = makeState({
      users: [{ id: 'actor', isActive: true, roleIds: ['second-admin-role'] }],
      roles: [ADMIN_FULL, SECOND_ADMIN_FULL],
    });
    expect(codes(state, { kind: 'role', roleId: 'admin-role', isActive: false })).toEqual([]);
  });

  it('ловит потерю admin: full при правке собственной роли', () => {
    const state = makeState({
      users: [{ id: 'actor', isActive: true, roleIds: ['admin-role'] }],
      roles: [ADMIN_FULL, SECOND_ADMIN_FULL],
    });
    const change: AdminGuardChange = {
      kind: 'role',
      roleId: 'admin-role',
      permissions: [{ moduleKey: 'admin', level: 'view' }],
    };
    expect(codes(state, change)).toContain('self_remove_admin');
  });

  it('возвращает текст для каждого нарушения', () => {
    const issues = checkAdminGuard(makeState(), { kind: 'user', userId: 'actor', isActive: false });
    expect(issues.length).toBeGreaterThan(0);
    for (const issue of issues) expect(issue.message.length).toBeGreaterThan(0);
  });
});
