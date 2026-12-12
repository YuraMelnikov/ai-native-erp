import { describe, expect, it } from 'vitest';
import { userActions } from '../../src/access/user-actions.js';
import { checkUserChange, type AccessUser, type UserChangeKind } from '../../src/access/user-change.js';
import type { AccessLevel } from '../../src/access/levels.js';
import { levels } from './helpers.js';

function user(id: string, admin: AccessLevel): AccessUser {
  return { id, levels: levels(admin) };
}

const actionByKind: Record<UserChangeKind, keyof ReturnType<typeof userActions>> = {
  profile: 'editProfile',
  roles: 'editRoles',
  departments: 'editDepartments',
  allDepartments: 'setAllDepartments',
  resetPassword: 'resetPassword',
  activate: 'activate',
  deactivate: 'deactivate',
  sessions: 'revokeSessions',
};

describe('userActions', () => {
  it('full-админ может всё с любым пользователем', () => {
    const actions = userActions(user('actor', 'full'), user('other', 'full'));
    expect(actions.create.allowed).toBe(true);
    for (const action of Object.values(actions)) expect(action.allowed).toBe(true);
  });

  it('edit-админ управляет только теми, кто ниже', () => {
    const actions = userActions(user('actor', 'edit'), user('other', 'edit'));
    expect(actions.editRoles.allowed).toBe(false);
    expect(actions.editRoles.reason).toEqual(expect.any(String));
    expect(actions.deactivate.allowed).toBe(false);
    expect(actions.create.allowed).toBe(true);
  });

  it('view-админ не меняет пользователей и не создаёт их', () => {
    const actions = userActions(user('actor', 'view'), user('other', 'none'));
    expect(actions.create.allowed).toBe(false);
    for (const action of Object.values(actions)) expect(action.allowed).toBe(false);
  });

  it('себе роли, подразделения и деактивацию не показывает', () => {
    const actions = userActions(user('same', 'full'), user('same', 'full'));
    expect(actions.editRoles.allowed).toBe(false);
    expect(actions.editDepartments.allowed).toBe(false);
    expect(actions.setAllDepartments.allowed).toBe(false);
    expect(actions.deactivate.allowed).toBe(false);
    expect(actions.editProfile.allowed).toBe(true);
  });

  it('без цели (создание) считает действия по уровню актора', () => {
    expect(userActions(user('actor', 'edit'), null).create.allowed).toBe(true);
    expect(userActions(user('actor', 'view'), null).create.allowed).toBe(false);
  });

  it('эквивалентен checkUserChange по каждому действию', () => {
    const actorLevels: AccessLevel[] = ['none', 'view', 'edit', 'full'];
    const targetLevels: AccessLevel[] = ['none', 'view', 'edit', 'full'];

    for (const actorLevel of actorLevels) {
      for (const targetLevel of targetLevels) {
        for (const self of [false, true]) {
          const actor = user('actor', actorLevel);
          const target = self ? user('actor', targetLevel) : user('other', targetLevel);
          const actions = userActions(actor, target);

          for (const [kind, action] of Object.entries(actionByKind) as Array<[UserChangeKind, keyof typeof actions]>) {
            const expected = checkUserChange(actor, target, kind).length === 0;
            expect(actions[action].allowed, `${actorLevel} -> ${targetLevel}, self=${self}, ${kind}`).toBe(expected);
            if (!expected) expect(actions[action].reason).toEqual(expect.any(String));
          }
        }
      }
    }
  });
});
