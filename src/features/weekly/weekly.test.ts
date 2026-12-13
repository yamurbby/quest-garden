import { describe, expect, it } from 'vitest';
import type { Task, TaskCompletion } from '../tasks/model';
import { computeWeeklyStats, summaryMessage } from './weeklyStats';
import { lastCompletedWeekStart, weekToSummarize } from './summaryRules';

const c = (id: string, at: Date): TaskCompletion => ({ id, taskId: id, completedAt: at.toISOString() });

describe('haftalık istatistik', () => {
  it('tamamlamaları yerel günlere göre sayar', () => {
    const completions = [
      c('1', new Date(2026, 9, 19, 9)), // Pzt
      c('2', new Date(2026, 9, 19, 21)),
      c('3', new Date(2026, 9, 25, 23, 50)), // Pazar, saat geri alınan gün
      c('4', new Date(2026, 9, 26, 0, 0)), // sonraki hafta
      c('5', new Date(2026, 9, 18, 23, 59)), // önceki hafta
    ];
    const s = computeWeeklyStats(completions, '2026-10-19');
    expect(s.totalCompleted).toBe(3);
    expect(s.completedPerDay).toEqual([2, 0, 0, 0, 0, 0, 1]);
    expect(s.bestDayIndex).toBe(0);
    expect(summaryMessage(s)).toContain('3');
  });

  it('geri alınan tamamlama kaynaktan silinince istatistik düşer', () => {
    const all = [c('1', new Date(2026, 9, 13, 9)), c('2', new Date(2026, 9, 14, 9))];
    expect(computeWeeklyStats(all, '2026-10-12').totalCompleted).toBe(2);
    expect(computeWeeklyStats(all.filter((x) => x.taskId !== '1'), '2026-10-12').totalCompleted).toBe(1);
  });

  it('boş hafta için sakin bir mesaj üretir', () => {
    expect(summaryMessage(computeWeeklyStats([], '2026-10-12')).length).toBeGreaterThan(10);
  });
});

describe('açılışta özet', () => {
  const task: Task = { id: 'a', title: 'a', createdAt: new Date(2026, 9, 1).toISOString(), updatedAt: '', status: 'active' };

  it('Pazartesi 00.00 sonrası önceki haftayı özetler', () => {
    expect(lastCompletedWeekStart('2026-10-12')).toBe('2026-10-05');
    expect(weekToSummarize('2026-10-12', new Set(), [task])).toBe('2026-10-05');
  });
  it('gösterilmiş haftayı tekrar açmaz', () => {
    expect(weekToSummarize('2026-10-12', new Set(['2026-10-05']), [task])).toBeNull();
  });
  it('haftalar sonra açılınca yalnızca son tamamlanmış haftayı seçer', () => {
    expect(weekToSummarize('2026-11-20', new Set(), [task])).toBe('2026-11-09');
  });
  it('uygulama o hafta kullanılmadıysa özet açmaz', () => {
    const fresh = { ...task, createdAt: new Date(2026, 9, 12, 10).toISOString() };
    expect(weekToSummarize('2026-10-12', new Set(), [fresh])).toBeNull();
    expect(weekToSummarize('2026-10-12', new Set(), [])).toBeNull();
  });
});
