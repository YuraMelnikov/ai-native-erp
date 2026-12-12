'use client';

import { useCallback, useState } from 'react';
import type { FieldError, FieldValues, Path, UseFormReturn } from 'react-hook-form';
import { ApiError, errorMessage } from './api';

export interface SplitIssues<F extends string> {
  fields: { field: F; message: string }[];
  general: string[];
}

/**
 * Делит ошибку сервера на ошибки у полей формы и общие тексты. Показываются все сразу:
 * не заставляем человека чинить по одной.
 */
export function splitApiIssues<F extends string>(error: unknown, knownFields: readonly F[]): SplitIssues<F> {
  if (!(error instanceof ApiError)) return { fields: [], general: [errorMessage(error)] };
  if (error.issues.length === 0) return { fields: [], general: [error.message] };
  const fields: SplitIssues<F>['fields'] = [];
  const general: string[] = [];
  for (const issue of error.issues) {
    if ((knownFields as readonly string[]).includes(issue.path)) {
      fields.push({ field: issue.path as F, message: issue.message });
    } else {
      general.push(issue.message);
    }
  }
  return { fields, general };
}

/** Все сообщения поля: при criteriaMode 'all' RHF хранит их в types, иначе — одно в message. */
export function allMessages(error: FieldError | undefined): string[] {
  if (!error) return [];
  const fromTypes = Object.values(error.types ?? {}).flatMap((value) => (Array.isArray(value) ? value : [value]));
  const list = (fromTypes.length > 0 ? fromTypes : [error.message]).filter(
    (message): message is string => typeof message === 'string',
  );
  return [...new Set(list)];
}

/**
 * Отказ сервера для формы: ошибки известных полей — к полям, остальное — общим списком над формой.
 * Поле, которого сервер не прислал, не трогаем: старые ошибки ввода остаются на месте.
 */
export function useServerErrors<T extends FieldValues>(form: UseFormReturn<T>, fields: readonly Path<T>[]) {
  const [general, setGeneralState] = useState<string[]>([]);
  const onError = useCallback(
    (error: unknown) => {
      const split = splitApiIssues(error, fields);
      split.fields.forEach((field) => form.setError(field.field, { message: field.message }));
      setGeneralState(split.general);
    },
    [form, fields],
  );
  const clear = useCallback(() => setGeneralState([]), []);
  return { general, onError, clear, setGeneral: setGeneralState };
}
