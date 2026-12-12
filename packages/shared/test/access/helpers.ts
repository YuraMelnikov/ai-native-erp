import { describe, expect, it } from 'vitest';
import type { AccessLevel } from '../../src/access/levels.js';
import type { AccessLevels } from '../../src/access/effective-level.js';

export function levels(admin: AccessLevel): AccessLevels {
  return { admin };
}
