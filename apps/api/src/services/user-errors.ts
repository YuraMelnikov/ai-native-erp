import type { UserChangeIssue } from '@erp/shared';
import { AppError } from '../errors.js';

/** Все нарушения «кто над кем» одним 403 forbidden_change (ТЗ §8). */
export function forbiddenChange(issues: readonly UserChangeIssue[]): AppError {
  return new AppError(
    403,
    'forbidden_change',
    issues.map((issue) => issue.message).join(' '),
    issues.map((issue) => ({ path: 'user', message: issue.message })),
  );
}
