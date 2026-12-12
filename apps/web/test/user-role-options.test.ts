import { effectiveLevels, type AccessLevel } from '@erp/shared';
import { describe, expect, it } from 'vitest';
import { blockedRoleAssignments, type AssignableRole } from '../src/lib/user-role-options.js';

function role(id: string, adminLevel: AccessLevel): AssignableRole {
  return { id, name: id, isActive: true, permissions: [{ moduleKey: 'admin', level: adminLevel }] };
}

function actor(adminLevel: AccessLevel): { id: string; levels: ReturnType<typeof effectiveLevels> } {
  return {
    id: 'actor',
    levels: effectiveLevels([{ isActive: true, permissions: [{ moduleKey: 'admin', level: adminLevel }] }]),
  };
}

const ROLES = [role('full', 'full'), role('edit', 'edit'), role('view', 'view')];

describe('выбор ролей при создании пользователя', () => {
  it('edit-админ не может выдать роль своего или более высокого уровня', () => {
    const blocked = blockedRoleAssignments(actor('edit'), ROLES, []);
    expect(blocked.map((item) => item.id)).toEqual(['full', 'edit']);
    expect(blocked[0]?.reason).toContain('admin: full');
  });

  it('full-админ может выдать любую роль', () => {
    expect(blockedRoleAssignments(actor('full'), ROLES, [])).toEqual([]);
  });

  it('уже выбранную роль не блокирует, чтобы её можно было снять', () => {
    expect(blockedRoleAssignments(actor('edit'), ROLES, ['edit']).map((item) => item.id)).not.toContain('edit');
  });

  it('учитывает уже выбранные роли при проверке следующей', () => {
    // Наблюдатель уже выбран; всё, что поднимает цель до admin: edit и выше, заблокировано.
    expect(blockedRoleAssignments(actor('edit'), ROLES, ['view']).map((item) => item.id)).toEqual(['full', 'edit']);
  });
});
