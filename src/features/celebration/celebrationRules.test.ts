import { describe, expect, it } from 'vitest';
import type { Task, TaskCompletion } from '../tasks/model';
import { indexCompletions } from '../tasks/taskRules';
import { shouldCelebrate } from './celebrationRules';

const today = '2026-10-12';
const t = (id: string, extra: Partial<Task> = {}): Task => ({
  id, title: id, createdAt: '', updatedAt: '', status: 'active', ...extra,
});
const c = (taskId: string): TaskCompletion => ({ id: taskId, taskId, completedAt: new Date(2026, 9, 12, 10).toISOString() });

describe('günlük kutlama', () => {
  it('planlı görev yoksa kutlama yok (tarihsizler sayılmaz)', () => {
    expect(shouldCelebrate([t('a')], indexCompletions([c('a')]), today, false)).toBe(false);
  });
  it('bugünkü tüm aktif görevler bitince kutlar', () => {
    const tasks = [t('a', { scheduledDate: today }), t('b', { scheduledDate: today }), t('x')];
    expect(shouldCelebrate(tasks, indexCompletions([c('a')]), today, false)).toBe(false);
    expect(shouldCelebrate(tasks, indexCompletions([c('a'), c('b')]), today, false)).toBe(true);
  });
  it('arşivlenen görev kümeden çıkar', () => {
    const tasks = [t('a', { scheduledDate: today }), t('b', { scheduledDate: today, status: 'archived' })];
    expect(shouldCelebrate(tasks, indexCompletions([c('a')]), today, false)).toBe(true);
  });
  it('aynı gün ikinci kez kutlamaz', () => {
    const tasks = [t('a', { scheduledDate: today })];
    expect(shouldCelebrate(tasks, indexCompletions([c('a')]), today, true)).toBe(false);
  });
});
