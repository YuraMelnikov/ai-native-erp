export interface Permit {
  readonly allowed: boolean;
  readonly reason: string | null;
}

/** Одно разрешение для UI: `allowed` — можно ли действие, `reason` — почему нельзя. */
export function permit(issues: readonly { readonly message: string }[]): Permit {
  if (issues.length === 0) return { allowed: true, reason: null };
  return { allowed: false, reason: issues.map((issue) => issue.message).join(' ') };
}
