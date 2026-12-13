import { STORES, getAll, replaceAll } from '../../database/db';
import type { Task, TaskCompletion } from '../tasks/model';
import type { Habit } from '../habits/model';
import type { WeeklySummaryView } from '../weekly/summaryRepository';
import type { GameProgress } from '../games/progressRules';
import { backupFileName, createBackup, parseBackup, type BackupData } from './backupRules';

export const backupService = {
  async exportAll(): Promise<BackupData> {
    const [tasks, completions, habits, weeklySummaryViews, celebrations, gameProgress] = await Promise.all([
      getAll<Task>(STORES.tasks),
      getAll<TaskCompletion>(STORES.completions),
      getAll<Habit>(STORES.habits),
      getAll<WeeklySummaryView>(STORES.weeklySummaryViews),
      getAll<{ date: string; shownAt: string }>(STORES.celebrations),
      getAll<GameProgress>(STORES.gameProgress),
    ]);
    return createBackup({ tasks, completions, habits, weeklySummaryViews, celebrations, gameProgress });
  },

  /** Yedeği indirilebilir dosya olarak verir. */
  async download(): Promise<void> {
    const data = await this.exportAll();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = backupFileName();
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  /** Dosyayı doğrular ve mevcut verilerin yerine tek işlemde yazar. Sorun varsa hiçbir şey değişmez. */
  async importFromText(text: string): Promise<{ ok: true; taskCount: number } | { ok: false; error: string }> {
    const parsed = parseBackup(text);
    if (!parsed.ok) return parsed;
    const d = parsed.data;
    await replaceAll({
      [STORES.tasks]: d.tasks,
      [STORES.completions]: d.completions,
      [STORES.habits]: d.habits,
      [STORES.weeklySummaryViews]: d.weeklySummaryViews,
      [STORES.celebrations]: d.celebrations,
      // Eski yedeklerde oyun puanı yoksa mevcut puanlara dokunma
      ...(d.gameProgress ? { [STORES.gameProgress]: d.gameProgress } : {}),
    });
    return { ok: true, taskCount: d.tasks.length };
  },
};
