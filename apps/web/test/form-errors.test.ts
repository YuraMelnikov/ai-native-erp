import { describe, expect, it } from 'vitest';
import { ApiError } from '../src/lib/api.js';
import { allMessages, splitApiIssues } from '../src/lib/form-errors.js';

describe('splitApiIssues', () => {
  it('делит ошибки на поля и общие', () => {
    const error = new ApiError(400, 'validation', 'Проверьте поля', [
      { path: 'name', message: 'Имя занято' },
      { path: 'other', message: 'Общая' },
    ]);
    expect(splitApiIssues(error, ['name'])).toEqual({
      fields: [{ field: 'name', message: 'Имя занято' }],
      general: ['Общая'],
    });
  });

  it('ошибка без issues — общий текст', () => {
    expect(splitApiIssues(new ApiError(403, 'forbidden', 'Нет доступа'), ['name'])).toEqual({
      fields: [],
      general: ['Нет доступа'],
    });
  });

  it('не-ApiError — общий текст', () => {
    expect(splitApiIssues(new Error('boom'), ['name'])).toEqual({ fields: [], general: ['boom'] });
  });
});

describe('allMessages', () => {
  it('возвращает пусто без ошибки', () => {
    expect(allMessages(undefined)).toEqual([]);
  });

  it('берёт сообщения из message и types без повторов', () => {
    expect(allMessages({ type: 'manual', message: 'a' } as never)).toEqual(['a']);
    expect(allMessages({ type: 'manual', types: { min: 'b', max: 'b' } } as never)).toEqual(['b']);
  });
});
