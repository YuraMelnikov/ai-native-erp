import type { ReactNode } from 'react';
import { cn } from '@/lib/format';

type BadgeTone = 'slate' | 'green' | 'red' | 'amber';

const BADGE_TONES: Record<BadgeTone, string> = {
  slate: 'bg-accent text-foreground-soft',
  green: 'bg-success-soft text-success-text',
  red: 'bg-danger-soft text-danger-text',
  amber: 'bg-warning-soft text-warning-text',
};

export function Badge({ children, tone = 'slate' }: { children: ReactNode; tone?: BadgeTone }) {
  return <span className={cn('inline-flex rounded px-1.5 py-0.5 text-xs', BADGE_TONES[tone])}>{children}</span>;
}
