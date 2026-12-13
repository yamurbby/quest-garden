import { describe, expect, it } from 'vitest';
import type { Task } from '../tasks/model';
import { indexCompletions, isOverdue, groupForToday } from '../tasks/taskRules';
import { describeSchedule, isDueOn, needsInstance, normalizeSchedule } from './habitRules';
import type { Habit } from './model';

const habit = (extra: Partial<Habit> = {}): Habit => ({
  id: 'h', title: 'Su iç', schedule: { type: 'daily' }, status: 'active', createdAt: '', updatedAt: '', ...extra,
});

describe('alışkanlık takvimi', () => {
  it('her gün ve belirli günler', () => {
    expect(isDueOn({ type: 'daily' }, '2026-10-17')).toBe(true);
    expect(isDueOn({ type: 'weekly', days: [0, 2] }, '2026-10-12')).toBe(true); // Pzt
    expect(isDueOn({ type: 'weekly', days: [0, 2] }, '2026-10-13')).toBe(false); // Sal
  });
  it('takvimi temizler ve açıklar', () => {
    expect(normalizeSchedule({ type: 'weekly', days: [] })).toBeNull();
    expect(normalizeSchedule({ type: 'weekly', days: [0, 1, 2, 3, 4, 5, 6] })).toEqual({ type: 'daily' });
    expect(normalizeSchedule({ type: 'weekly', days: [4, 0, 4] })).toEqual({ type: 'weekly', days: [0, 4] });
    expect(describeSchedule({ type: 'weekly', days: [0, 1, 2, 3, 4] })).toBe('Hafta içi her gün');
    expect(describeSchedule({ type: 'weekly', days: [5, 6] })).toBe('Hafta sonları');
    expect(describeSchedule({ type: 'weekly', days: [0, 3] })).toBe('Pzt, Per');
  });
});

describe('tekrar üretimi', () => {
  const today = '2026-10-15';
  it('günde bir kez üretilir, silinen geri gelmez', () => {
    expect(needsInstance(habit(), today, [])).toBe(true);
    expect(needsInstance(habit({ lastGeneratedDate: today }), today, [])).toBe(false);
    expect(needsInstance(habit({ lastGeneratedDate: '2026-10-14' }), today, [])).toBe(true);
  });
  it('duraklatılan veya o gün olmayan alışkanlık üretmez', () => {
    expect(needsInstance(habit({ status: 'paused' }), today, [])).toBe(false);
    expect(needsInstance(habit({ schedule: { type: 'weekly', days: [0] } }), today, [])).toBe(false);
  });
  it('kaçırılan tekrar gecikmiş sayılmaz', () => {
    const missed: Task = { id: 'h@2026-10-14', title: 'Su iç', createdAt: '', updatedAt: '', status: 'active', scheduledDate: '2026-10-14', habitId: 'h' };
    const idx = indexCompletions([]);
    expect(isOverdue(missed, idx, today)).toBe(false);
    expect(groupForToday([missed], idx, today).overdue).toEqual([]);
  });
});
