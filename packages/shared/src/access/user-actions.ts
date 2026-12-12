import { effectiveLevels } from './effective-level.js';
import { compareLevels } from './levels.js';
import { permit, type Permit } from './permit.js';
import { checkUserChange, USER_CHANGE_MESSAGES, type AccessUser, type UserChangeKind } from './user-change.js';

export interface UserActions {
  readonly create: Permit;
  readonly editProfile: Permit;
  readonly editRoles: Permit;
  readonly editDepartments: Permit;
  readonly setAllDepartments: Permit;
  readonly resetPassword: Permit;
  readonly activate: Permit;
  readonly deactivate: Permit;
  readonly revokeSessions: Permit;
}

const NO_LEVELS = effectiveLevels([]);

/**
 * Действия актора над пользователем — те же правила, что и при записи, чтобы UI
 * не показывал кнопку, которую API отклонит. `target = null` — создание нового.
 */
export function userActions(actor: AccessUser, target: AccessUser | null): UserActions {
  const create = permit(
    compareLevels(actor.levels.admin, 'edit') >= 0 ? [] : [{ message: USER_CHANGE_MESSAGES.insufficient_level }],
  );
  const subject: AccessUser = target ?? { id: '', levels: NO_LEVELS };
  const forKind = (kind: UserChangeKind): Permit => permit(checkUserChange(actor, subject, kind));

  return {
    create,
    editProfile: forKind('profile'),
    editRoles: forKind('roles'),
    editDepartments: forKind('departments'),
    setAllDepartments: forKind('allDepartments'),
    resetPassword: forKind('resetPassword'),
    activate: forKind('activate'),
    deactivate: forKind('deactivate'),
    revokeSessions: forKind('sessions'),
  };
}
