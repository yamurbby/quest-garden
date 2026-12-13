import { describe, expect, it } from 'vitest';
import type { Task, TaskCompletion } from './model';
import { groupForToday, indexCompletions, isOverdue, tasksForDay, validateTitle, MAX_TITLE_LENGTH } from './taskRules';

const task = (id: string, extra: Partial<Task> = {}): Task => ({
  id, title: id, createdAt: '2026-10-01T08:00:00.000Z', updatedAt: '2026-10-01T08:00:00.000Z', status: 'active', ...extra,
});
const done = (taskId: string, at: Date): TaskCompletion => ({ id: 'c-' + taskId, taskId, completedAt: at.toISOString() });

describe('başlık doğrulama', () => {
  it('boşlukları temizler, boşları reddeder', () => {
    expect(validateTitle('  Su iç  ')).toEqual({ ok: true, title: 'Su iç' });
    expect(validateTitle('   ').ok).toBe(false);
    expect(validateTitle('').ok).toBe(false);
  });
  it('çok uzun başlığı reddeder, aynı adlara izin verir', () => {
    expect(validateTitle('a'.repeat(MAX_TITLE_LENGTH + 1)).ok).toBe(false);
    expect(validateTitle('a'.repeat(MAX_TITLE_LENGTH)).ok).toBe(true);
  });
});

describe('gecikme ve Bugün grupları', () => {
  const today = '2026-10-12';
  const tasks = [
    task('gecmis', { scheduledDate: '2026-10-10' }),
    task('gecmis-bitti', { scheduledDate: '2026-10-10' }),
    task('gecmis-arsiv', { scheduledDate: '2026-10-10', status: 'archived' }),
    task('bugun', { scheduledDate: today }),
    task('tarihsiz'),
    task('tarihsiz-dun-bitti'),
    task('tarihsiz-bugun-bitti'),
    task('yarin', { scheduledDate: '2026-10-13' }),
  ];
  const completions = indexCompletions([
    done('gecmis-bitti', new Date(2026, 9, 10, 12)),
    done('tarihsiz-dun-bitti', new Date(2026, 9, 11, 12)),
    done('tarihsiz-bugun-bitti', new Date(2026, 9, 12, 9)),
  ]);

  it('yalnızca açık, aktif ve tarihi geçmiş görevler gecikmiştir', () => {
    expect(isOverdue(tasks[0], completions, today)).toBe(true);
    expect(isOverdue(tasks[1], completions, today)).toBe(false);
    expect(isOverdue(tasks[2], completions, today)).toBe(false);
    expect(isOverdue(tasks[3], completions, today)).toBe(false);
    expect(isOverdue(tasks[4], completions, today)).toBe(false);
  });

  it('Bugün ekranını gruplar', () => {
    const g = groupForToday(tasks, completions, today);
    expect(g.overdue.map((t) => t.id)).toEqual(['gecmis']);
    expect(g.today.map((t) => t.id)).toEqual(['bugun']);
    expect(g.undated.map((t) => t.id).sort()).toEqual(['tarihsiz', 'tarihsiz-bugun-bitti']);
    expect(g.upcoming.map((t) => t.id)).toEqual(['yarin']);
  });

  it('Hafta günlerine planlı ve o gün biten tarihsiz görevleri koyar', () => {
    expect(tasksForDay(tasks, completions, '2026-10-11').map((t) => t.id)).toEqual(['tarihsiz-dun-bitti']);
    expect(tasksForDay(tasks, completions, '2026-10-10').map((t) => t.id)).toEqual(['gecmis', 'gecmis-bitti']);
  });
});
