import { redirect } from 'next/navigation';

/** Разделы выбираются вкладками в `admin/layout.tsx`; корень модуля ведёт на первый раздел. */
export default function AdminIndex() {
  redirect('/admin/users');
}
