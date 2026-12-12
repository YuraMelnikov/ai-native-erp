import { describe, expect, it } from 'vitest';
import { Prisma } from '../../src/generated/prisma/client.js';
import {
  classifyRoleUniqueConflict,
  classifyUserUniqueConflict,
  uniqueConstraintIdentifiers,
} from '../../src/services/unique-violation.js';

function p2002(meta: Record<string, unknown>): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
    meta,
  });
}

function adapter(index: string): Record<string, unknown> {
  return { driverAdapterError: { cause: { constraint: { index } } } };
}

describe('классификация P2002', () => {
  it('различает login и externalId по имени constraint', () => {
    expect(classifyUserUniqueConflict(p2002(adapter('users_login_key')))).toBe('login_taken');
    expect(classifyUserUniqueConflict(p2002(adapter('users_externalId_key')))).toBe('external_id_taken');
  });

  it('читает meta.target, если драйвер не отдал имя constraint', () => {
    expect(classifyUserUniqueConflict(p2002({ target: ['login'] }))).toBe('login_taken');
    expect(classifyUserUniqueConflict(p2002({ target: ['externalId'] }))).toBe('external_id_taken');
    expect(classifyUserUniqueConflict(p2002({ target: 'users_login_key' }))).toBe('login_taken');
    expect(uniqueConstraintIdentifiers(p2002({ target: ['login'] }))).toEqual(new Set(['login']));
  });

  it('не-имя роли — общий conflict, а не role_name_taken', () => {
    expect(classifyRoleUniqueConflict(p2002(adapter('roles_slug_key')))).toBe('conflict');
    expect(classifyRoleUniqueConflict(p2002({ target: ['slug'] }))).toBe('conflict');
    expect(classifyRoleUniqueConflict(p2002(adapter('roles_name_key')))).toBe('role_name_taken');
    expect(classifyUserUniqueConflict(p2002(adapter('user_roles_pkey')))).toBe('conflict');
  });

  it('не трогает не-P2002', () => {
    expect(classifyUserUniqueConflict(new Error('boom'))).toBeNull();
    expect(classifyRoleUniqueConflict(new Error('boom'))).toBeNull();
    const missing = new Prisma.PrismaClientKnownRequestError('not found', {
      code: 'P2025',
      clientVersion: 'test',
    });
    expect(classifyUserUniqueConflict(missing)).toBeNull();
  });
});
