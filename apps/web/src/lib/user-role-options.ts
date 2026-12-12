import { effectiveLevels, userActions, type AccessLevel, type AccessLevels } from '@erp/shared';

export interface AssignableRole {
  readonly id: string;
  readonly name: string;
  readonly isActive: boolean;
  readonly permissions: ReadonlyArray<{ readonly moduleKey: string; readonly level: AccessLevel }>;
}

export interface BlockedRole {
  readonly id: string;
  readonly reason: string;
}

/**
 * Роли, которые актор не может выдать в форме создания пользователя. Правило — то же, что на
 * сервере (`userActions`/`checkUserChange`): цель не ниже актора доступна только admin: full.
 * Уже выбранные роли не блокируем, иначе чекбокс нельзя было бы снять.
 */
export function blockedRoleAssignments(
  actor: { readonly id: string; readonly levels: AccessLevels },
  roles: readonly AssignableRole[],
  selectedIds: readonly string[],
): BlockedRole[] {
  const selected = roles.filter((role) => selectedIds.includes(role.id));

  return roles.flatMap((role) => {
    if (selectedIds.includes(role.id)) return [];
    const target = { id: '', levels: effectiveLevels([...selected, role]) };
    const permit = userActions(actor, target).editRoles;
    if (permit.allowed) return [];
    return [{ id: role.id, reason: `Роль «${role.name}»: ${permit.reason ?? 'недоступна'}` }];
  });
}
