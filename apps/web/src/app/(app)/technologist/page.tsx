'use client';

import { Alert, EmptyState } from '@/components/ui';
import { useMe } from '@/hooks/use-me';

/** Пустой модуль «Технолог»: права выдаются через матрицу ролей, раздел наполнят позже. */
export default function TechnologistPage() {
  const me = useMe();
  const technologist = me.data?.modules.find((entry) => entry.key === 'technologist');

  // Меню модуль уже скрыло; сюда попадают по прямой ссылке — объясняем, а не показываем пустой экран.
  if (!technologist || technologist.level === 'none') {
    return (
      <div className="mx-auto max-w-xl" data-testid="forbidden">
        <Alert messages={['Нет доступа к модулю «Технолог». Обратитесь к администратору.']} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-xl font-semibold">Технолог</h1>
      <EmptyState title="Модуль в разработке" description="Раздел работы технолога появится позже." />
    </div>
  );
}
