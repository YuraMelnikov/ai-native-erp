'use client';

import type { ReactNode } from 'react';
import { Shell } from '@/components/shell';
import { Spinner } from '@/components/ui';
import { useRequireMe } from '@/lib/use-require-me';

export default function AppLayout({ children }: { children: ReactNode }) {
  const me = useRequireMe();

  if (me.isLoading || !me.data) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner />
      </div>
    );
  }

  return <Shell me={me.data}>{children}</Shell>;
}
