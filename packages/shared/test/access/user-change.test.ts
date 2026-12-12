import { describe, expect, it } from 'vitest';
import {
  checkUserChange,
  isTargetStronger,
  USER_CHANGE_MESSAGES,
  type AccessUser,
  type UserChangeKind,
} from '../../src/access/user-change.js';
import type { AccessLevel } from '../../src/access/levels.js';
import { levels } from './helpers.js';

function user(id: string, admin: AccessLevel): AccessUser {
  return { id, levels: levels(admin) };
}

const kinds: UserChangeKind[] = [
  'profile',
  'roles',
  'departments',
  'allDepartments',
  'resetPassword',
  'activate',
  'deactivate',
  'sessions',
];

describe('isTargetStronger', () => {
  it('считает целевого пользователя сильнее при равном или большем уровне', () => {
    expect(isTargetStronger(user('a', 'edit'), user('b', 'view'))).toBe(false);
    expect(isTargetStronger(user('a', 'edit'), user('b', 'edit'))).toBe(true);
    expect(isTargetStronger(user('a', 'edit'), user('b', 'full'))).toBe(true);
    expect(isTargetStronger(user('a', 'full'), user('b', 'full'))).toBe(true);
  });
});

describe('checkUserChange', () => {
  it('full-админ может менять равного и слабее', () => {
    for (const kind of kinds) {
      expect(checkUserChange(user('actor', 'full'), user('other', 'full'), kind)).toEqual([]);
    }
  });

  it('edit-админ может менять только тех, кто ниже', () => {
    for (const kind of kinds) {
      expect(checkUserChange(user('actor', 'edit'), user('other', 'view'), kind)).toEqual([]);
      expect(checkUserChange(user('actor', 'edit'), user('other', 'none'), kind)).toEqual([]);
      expect(checkUserChange(user('actor', 'edit'), user('other', 'edit'), kind).map((i) => i.code)).toContain(
        'target_too_high',
      );
      expect(checkUserChange(user('actor', 'edit'), user('other', 'full'), kind).map((i) => i.code)).toContain(
        'target_too_high',
      );
    }
  });

  it('view и none не меняют пользователей', () => {
    for (const kind of kinds) {
      expect(checkUserChange(user('actor', 'view'), user('other', 'none'), kind).map((i) => i.code)).toEqual([
        'insufficient_level',
      ]);
      expect(checkUserChange(user('actor', 'none'), user('other', 'none'), kind).map((i) => i.code)).toEqual([
        'insufficient_level',
      ]);
    }
  });

  it('себе нельзя менять роли, подразделения и allDepartments', () => {
    const actor = user('same', 'full');
    expect(checkUserChange(actor, user('same', 'full'), 'roles').map((i) => i.code)).toContain('self_roles');
    expect(checkUserChange(actor, user('same', 'full'), 'departments').map((i) => i.code)).toContain(
      'self_departments',
    );
    expect(checkUserChange(actor, user('same', 'full'), 'allDepartments').map((i) => i.code)).toContain(
      'self_departments',
    );
    expect(checkUserChange(actor, user('same', 'full'), 'deactivate').map((i) => i.code)).toContain(
      'self_deactivate',
    );
  });

  it('себе можно менять профиль, пароль и завершать сессии', () => {
    const actor = user('same', 'edit');
    expect(checkUserChange(actor, user('same', 'edit'), 'profile')).toEqual([]);
    expect(checkUserChange(actor, user('same', 'edit'), 'resetPassword')).toEqual([]);
    expect(checkUserChange(actor, user('same', 'edit'), 'sessions')).toEqual([]);
  });

  it('возвращает тексты вместе с кодами', () => {
    const issues = checkUserChange(user('actor', 'view'), user('other', 'none'), 'roles');
    expect(issues).toHaveLength(1);
    expect(issues[0]?.message).toBe(USER_CHANGE_MESSAGES.insufficient_level);
  });
});
