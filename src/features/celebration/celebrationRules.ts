/**
 * Günlük kutlama kuralı (MVP):
 * - Kutlama kümesi: tarihi bugün olan AKTİF görevler. Tarihsizler dahil değildir.
 * - Kümede en az bir görev olmalı ve hepsi tamamlanmış olmalı.
 * - Bir gün için kutlama en fazla BİR KEZ gösterilir. Gösterildiği gün kaydedilir;
 *   bir görev geri alınıp yeniden tamamlansa da aynı gün tekrar gösterilmez.
 * - Kutlama yalnızca bir tamamlama eyleminden sonra değerlendirilir; arşivleme veya
 *   tarih değiştirme kutlamayı tetiklemez.
 */
import type { DateKey } from '../../shared/dates';
import type { Task } from '../tasks/model';
import type { CompletionIndex } from '../tasks/taskRules';

export function dailyPlannedTasks(tasks: Task[], day: DateKey): Task[] {
  return tasks.filter((t) => t.status === 'active' && t.scheduledDate === day);
}

export function areAllPlannedTasksDone(tasks: Task[], completions: CompletionIndex, day: DateKey): boolean {
  const planned = dailyPlannedTasks(tasks, day);
  return planned.length > 0 && planned.every((t) => completions.has(t.id));
}

export function shouldCelebrate(
  tasks: Task[],
  completions: CompletionIndex,
  day: DateKey,
  alreadyCelebrated: boolean,
): boolean {
  return !alreadyCelebrated && areAllPlannedTasksDone(tasks, completions, day);
}
