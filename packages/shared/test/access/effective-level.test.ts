import { describe, expect, it } from 'vitest';
import {
  effectiveLevel,
  effectiveLevels,
  hasAccess,
  type ActorRole,
} from '../../src/access/effective-level.js';
import type { AccessLevel } from '../../src/access/levels.js';
import type { ModuleKey } from '../../src/access/modules.js';

function role(
  permissions: ReadonlyArray<{ moduleKey: string; level: AccessLevel }>,
  isActive = true,
): ActorRole {
  return { isActive, permissions };
}

describe('effectiveLevel', () => {
  it('без ролей возвращает none', () => {
    expect(effectiveLevel([], 'admin')).toBe('none');
  });

  it('берёт максимум по активным ролям', () => {
    const roles = [role([{ moduleKey: 'admin', level: 'view' }]), role([{ moduleKey: 'admin', level: 'edit' }])];
    expect(effectiveLevel(roles, 'admin')).toBe('edit');
  });

  it('игнорирует неактивные роли', () => {
    expect(effectiveLevel([role([{ moduleKey: 'admin', level: 'full' }], false)], 'admin')).toBe('none');
    const mixed = [
      role([{ moduleKey: 'admin', level: 'full' }], false),
      role([{ moduleKey: 'admin', level: 'view' }]),
    ];
    expect(effectiveLevel(mixed, 'admin')).toBe('view');
  });

  it('игнорирует ключи вне реестра', () => {
    const roles = [
      role([
        { moduleKey: 'warehouse', level: 'full' },
        { moduleKey: 'admin', level: 'view' },
      ]),
    ];
    expect(effectiveLevel(roles, 'admin')).toBe('view');
    expect(effectiveLevel([role([{ moduleKey: 'warehouse', level: 'full' }])], 'admin')).toBe('none');
  });

  it('effectiveLevels строит карту по всем модулям реестра', () => {
    const levels = effectiveLevels([role([{ moduleKey: 'admin', level: 'edit' }])]);
    expect(levels.admin).toBe('edit');
  });
});

describe('hasAccess', () => {
  const levels = effectiveLevels([role([{ moduleKey: 'admin', level: 'edit' }])]);

  it('сравнивает с минимальным уровнем', () => {
    expect(hasAccess(levels, 'admin', 'none')).toBe(true);
    expect(hasAccess(levels, 'admin', 'view')).toBe(true);
    expect(hasAccess(levels, 'admin', 'edit')).toBe(true);
    expect(hasAccess(levels, 'admin', 'full')).toBe(false);
  });

  it('недостающий или чужой модуль считается none', () => {
    const empty = {} as Record<ModuleKey, AccessLevel>;
    expect(hasAccess(empty, 'admin', 'view')).toBe(false);
    expect(hasAccess(levels, 'warehouse' as ModuleKey, 'view')).toBe(false);
  });
});
