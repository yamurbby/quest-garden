import { describe, expect, it } from 'vitest';
import { createBackup, parseBackup } from './backupRules';

const task = { id: 't1', title: 'Su iç', createdAt: '2026-10-15T08:00:00.000Z', updatedAt: '2026-10-15T08:00:00.000Z', status: 'active', scheduledDate: '2026-10-15' };

describe('yedek', () => {
  it('oluşturulan yedek geri okunabilir', () => {
    const backup = createBackup({
      tasks: [task as never],
      completions: [{ id: 'c1', taskId: 't1', completedAt: '2026-10-15T09:00:00.000Z' }],
      habits: [{ id: 'h1', title: 'Yürü', schedule: { type: 'weekly', days: [0, 2] }, status: 'active', createdAt: '', updatedAt: '' }],
      weeklySummaryViews: [],
      celebrations: [],
    });
    const parsed = parseBackup(JSON.stringify(backup));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.tasks).toHaveLength(1);
      expect(parsed.data.habits[0].schedule).toEqual({ type: 'weekly', days: [0, 2] });
    }
  });
  it('bozuk veya yabancı dosyaları reddeder', () => {
    expect(parseBackup('merhaba').ok).toBe(false);
    expect(parseBackup(JSON.stringify({ app: 'baska-uygulama' })).ok).toBe(false);
    expect(parseBackup(JSON.stringify({ app: 'quest-garden', format: 99 })).ok).toBe(false);
    expect(parseBackup(JSON.stringify({ app: 'quest-garden', format: 1, tasks: [{ id: 1 }] })).ok).toBe(false);
    expect(parseBackup(JSON.stringify({ app: 'quest-garden', format: 1, tasks: [{ ...task, scheduledDate: '2026-02-31' }] })).ok).toBe(false);
  });

  it('oyun puanlarını taşır; eski yedeklerde alan yoksa eklemez', () => {
    const progress = { id: 'main', totalPoints: 2400, bestScore: 900, gamesPlayed: 5, updatedAt: '2026-10-15T09:00:00.000Z' } as const;
    const withGame = parseBackup(JSON.stringify(createBackup({ tasks: [], completions: [], habits: [], weeklySummaryViews: [], celebrations: [], gameProgress: [progress] })));
    expect(withGame.ok && withGame.data.gameProgress).toEqual([progress]);
    const old = parseBackup(JSON.stringify({ app: 'quest-garden', format: 1, tasks: [] }));
    expect(old.ok && old.data.gameProgress).toBeUndefined();
  });
});
