import { z } from 'zod';
import { ApiError } from '@/lib/api';

export const departmentFormSchema = z.object({
  name: z.string().trim().min(1, 'Укажите название').max(200),
  externalId: z.string().trim().max(100),
});

export type DepartmentFormValues = z.infer<typeof departmentFormSchema>;

export function errorText(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Не удалось сохранить. Повторите попытку.';
}

export function FieldMessages({ messages }: { messages: string[] }) {
  if (messages.length === 0) return null;
  return (
    <ul role="alert" className="mt-1 space-y-0.5 text-sm text-danger">
      {messages.map((message) => (
        <li key={message}>{message}</li>
      ))}
    </ul>
  );
}
