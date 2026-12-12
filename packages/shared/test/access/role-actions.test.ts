import { describe, expect, it } from 'vitest';
import type { AccessLevel } from '../../src/access/levels.js';
import type { RolePermission } from '../../src/access/effective-level.js';
import {
  checkRoleChange,
  isPermissionAssignable,
  ROLE_CHANGE_MESSAGES,
  roleActions,
} from '../../src/access/role-actions.js';
import { levels } from './helpers.js';

function permissions(level: AccessLevel): RolePermission[] {
  return [{ moduleKey: 'admin', level }];
}

describe('roleActions', () => {
  it('full-админ управляет любой ролью', () => {
    for (const level of ['none', 'view', 'edit', 'full'] as AccessLevel[]) {
      const actions = roleActions(levels('full'), permissions(level));
      expect(actions.edit.allowed).toBe(true);
      expect(actions.deactivate.allowed).toBe(true);
    }
  });

  it('edit-админ управляет только ролями ниже своего уровня', () => {
    expect(roleActions(levels('edit'), permissions('none')).edit.allowed).toBe(true);
    expect(roleActions(levels('edit'), permissions('view')).edit.allowed).toBe(true);
    expect(roleActions(levels('edit'), permissions('edit')).edit.allowed).toBe(false);
    expect(roleActions(levels('edit'), permissions('full')).edit.allowed).toBe(false);
  });

  it('view-админ не управляет ролями', () => {
    expect(roleActions(levels('view'), permissions('none')).edit.allowed).toBe(false);
    expect(roleActions(levels('view'), permissions('none')).edit.reason).toBe(ROLE_CHANGE_MESSAGES.insufficient_level);
  });
});

describe('checkRoleChange', () => {
  it('full-админ может выдать full', () => {
    expect(checkRoleChange(levels('full'), permissions('none'), { permissions: permissions('full') })).toEqual([]);
  });

  it('edit-админ не поднимает роль до своего уровня', () => {
    const current = permissions('none');
    for (const next of ['edit', 'full'] as AccessLevel[]) {
      expect(checkRoleChange(levels('edit'), current, { permissions: permissions(next) }).map((i) => i.code)).toContain(
        'escalation',
      );
    }
  });

  it('edit-админ не трогает роль своего уровня', () => {
    const current = permissions('edit');
    expect(
      checkRoleChange(levels('edit'), current, { permissions: permissions('view') }).map((i) => i.code),
    ).toContain('role_too_high');
  });

  it('edit-админ может понизить роль ниже своего уровня', () => {
    expect(checkRoleChange(levels('edit'), permissions('view'), { permissions: permissions('none') })).toEqual([]);
    expect(checkRoleChange(levels('edit'), permissions('none'), { permissions: permissions('view') })).toEqual([]);
  });

  it('edit-админ не может задать неизвестный модуль', () => {
    const next: RolePermission[] = [{ moduleKey: 'warehouse', level: 'full' }];
    expect(checkRoleChange(levels('edit'), [], { permissions: next }).map((i) => i.code)).toContain('escalation');
    expect(checkRoleChange(levels('full'), [], { permissions: next })).toEqual([]);
  });

  it('view-админ не меняет роли', () => {
    expect(checkRoleChange(levels('view'), [], { permissions: [] }).map((i) => i.code)).toEqual([
      'insufficient_level',
    ]);
  });

  it('эквивалентен roleActions', () => {
    for (const actor of ['none', 'view', 'edit', 'full'] as AccessLevel[]) {
      for (const role of ['none', 'view', 'edit', 'full'] as AccessLevel[]) {
        const perms = permissions(role);
        const actions = roleActions(levels(actor), perms);
        const expected = checkRoleChange(levels(actor), perms, { permissions: perms }).length === 0;
        expect(actions.edit.allowed).toBe(expected);
        expect(actions.deactivate.allowed).toBe(expected);
      }
    }
  });
});

describe('isPermissionAssignable', () => {
  it('full-админ может всё, включая модуль вне реестра', () => {
    for (const level of ['none', 'view', 'edit', 'full'] as AccessLevel[]) {
      expect(isPermissionAssignable(levels('full'), 'admin', level)).toBe(true);
    }
    expect(isPermissionAssignable(levels('full'), 'warehouse', 'full')).toBe(true);
  });

  it('edit-админ не выдаёт admin: edit/full и уровни выше своего', () => {
    expect(isPermissionAssignable(levels('edit'), 'admin', 'none')).toBe(true);
    expect(isPermissionAssignable(levels('edit'), 'admin', 'view')).toBe(true);
    expect(isPermissionAssignable(levels('edit'), 'admin', 'edit')).toBe(false);
    expect(isPermissionAssignable(levels('edit'), 'admin', 'full')).toBe(false);
    expect(isPermissionAssignable(levels('edit'), 'warehouse', 'view')).toBe(false);
  });

  it('view-админ не выдаёт ничего', () => {
    for (const level of ['none', 'view', 'edit', 'full'] as AccessLevel[]) {
      expect(isPermissionAssignable(levels('view'), 'admin', level)).toBe(false);
    }
  });
});
