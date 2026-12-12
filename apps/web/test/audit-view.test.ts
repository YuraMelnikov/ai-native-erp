import { describe, expect, it } from 'vitest';
import { actionTitle, changedFields, dayEndIso, dayStartIso, formatValue } from '../src/lib/audit-view.js';

describe('changedFields', () => {
  it('возвращает только изменившиеся поля и пропускает служебные', () => {
    const changes = changedFields(
      { name: 'A', updatedAt: '2026-01-01', roles: ['r1'] },
      { name: 'B', updatedAt: '2026-01-02', roles: ['r1'] },
    );
    expect(changes).toEqual([{ key: 'name', before: 'A', after: 'B' }]);
  });

  it('создание без before — все поля новые', () => {
    expect(changedFields(null, { name: 'A' })).toEqual([{ key: 'name', before: undefined, after: 'A' }]);
  });

  it('не-объекты сравнивает как одно значение', () => {
    expect(changedFields('a', 'b')).toEqual([{ key: 'значение', before: 'a', after: 'b' }]);
    expect(changedFields('a', 'a')).toEqual([]);
  });
});

describe('formatValue', () => {
  it('форматирует примитивы, массивы и объекты', () => {
    expect(formatValue(null)).toBe('—');
    expect(formatValue(true)).toBe('да');
    expect(formatValue(['a', 'b'])).toBe('a, b');
    expect(formatValue([])).toBe('—');
    expect(formatValue({ a: 1 })).toBe('{"a":1}');
  });
});

describe('actionTitle', () => {
  it('знает известные действия и показывает неизвестное кодом', () => {
    expect(actionTitle('reset_password')).toBe('Сброс пароля');
    expect(actionTitle('custom_action')).toBe('custom_action');
  });
});

describe('день для фильтра «С/По»', () => {
  it('начало и конец дня считаются по местному времени', () => {
    const start = new Date(dayStartIso('2026-12-12') as string);
    expect(start.getFullYear()).toBe(2026);
    expect(start.getMonth()).toBe(11);
    expect(start.getDate()).toBe(12);
    expect(start.getHours()).toBe(0);
    const end = new Date(dayEndIso('2026-12-12') as string);
    expect(end.getHours()).toBe(23);
    expect(end.getMinutes()).toBe(59);
  });

  it('пустая строка — undefined', () => {
    expect(dayStartIso('')).toBeUndefined();
    expect(dayEndIso('')).toBeUndefined();
  });
});
