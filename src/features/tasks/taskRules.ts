/**
 * Görevlerle ilgili saf iş kuralları. Arayüzden ve veritabanından bağımsızdır,
 * bu yüzden kolayca test edilebilir.
 */
import { dateKeyOfInstant, type DateKey } from '../../shared/dates';
import type { Task, TaskCompletion } from './model';

export const MAX_TITLE_LENGTH = 200;

export type TitleValidation = { ok: true; title: string } | { ok: false; error: string };

/** Başlığı temizler ve doğrular. Aynı adlı görevlere izin verilir. */
export function validateTitle(raw: string): TitleValidation {
  const title = raw.trim().replace(/\s+/g, ' ');
  if (title.length === 0) return { ok: false, error: 'Görev adı boş olamaz.' };
  if (title.length > MAX_TITLE_LENGTH) {
    return { ok: false, error: `Görev adı en fazla ${MAX_TITLE_LENGTH} karakter olabilir.` };
  }
  return { ok: true, title };
}

export type CompletionIndex = Map<string, TaskCompletion>;

export function indexCompletions(completions: TaskCompletion[]): CompletionIndex {
  const map: CompletionIndex = new Map();
  for (const c of completions) {
    const existing = map.get(c.taskId);
    // Normalde görev başına tek kayıt olur; olmazsa en erkenini kullan.
    if (!existing || c.completedAt < existing.completedAt) map.set(c.taskId, c);
  }
  return map;
}

export function isCompleted(task: Task, completions: CompletionIndex): boolean {
  return completions.has(task.id);
}

/**
 * Tarihi geçmiş, tamamlanmamış aktif görev.
 * Alışkanlık tekrarları gecikmiş sayılmaz: kaçırılan gün birikmez, ertesi gün yenisi gelir.
 */
export function isOverdue(task: Task, completions: CompletionIndex, today: DateKey): boolean {
  return (
    task.status === 'active' &&
    task.habitId === undefined &&
    task.scheduledDate !== undefined &&
    task.scheduledDate < today &&
    !completions.has(task.id)
  );
}

export interface TodayGroups {
  overdue: Task[];
  today: Task[];
  undated: Task[];
  upcoming: Task[];
}

/**
 * Yeni eklenen üstte. Tamamlanan görevler YER DEĞİŞTİRMEZ: satırların işaretleme
 * sırasında kayması yanlış satıra dokunmaya (özellikle hızlı çift dokunmada) yol açar.
 */
function sortForList(tasks: Task[], _completions: CompletionIndex): Task[] {
  return [...tasks].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * Bugün ekranındaki gruplar:
 * - Gecikmiş: tarihi geçmiş ve açık görevler
 * - Bugün: tarihi bugün olan görevler (tamamlananlar dahil)
 * - Tarihsiz: açık tarihsiz görevler + bugün tamamlanmış tarihsizler
 * - Yaklaşan: ileri tarihli görevler (kaybolmasınlar diye)
 */
export function groupForToday(tasks: Task[], completions: CompletionIndex, today: DateKey): TodayGroups {
  const groups: TodayGroups = { overdue: [], today: [], undated: [], upcoming: [] };
  for (const task of tasks) {
    if (task.status !== 'active') continue;
    const completion = completions.get(task.id);
    if (task.scheduledDate === undefined) {
      if (!completion || dateKeyOfInstant(completion.completedAt) === today) groups.undated.push(task);
    } else if (task.scheduledDate === today) {
      groups.today.push(task);
    } else if (task.scheduledDate < today) {
      if (!completion && task.habitId === undefined) groups.overdue.push(task);
    } else {
      groups.upcoming.push(task);
    }
  }
  groups.overdue = [...groups.overdue].sort((a, b) => a.scheduledDate!.localeCompare(b.scheduledDate!));
  groups.today = sortForList(groups.today, completions);
  groups.undated = sortForList(groups.undated, completions);
  groups.upcoming = [...groups.upcoming].sort((a, b) => a.scheduledDate!.localeCompare(b.scheduledDate!));
  return groups;
}

/**
 * Hafta ekranında bir güne düşen görevler:
 * o güne planlanmış aktif görevler + o gün tamamlanmış tarihsiz aktif görevler.
 */
export function tasksForDay(tasks: Task[], completions: CompletionIndex, day: DateKey): Task[] {
  const result = tasks.filter((task) => {
    if (task.status !== 'active') return false;
    if (task.scheduledDate !== undefined) return task.scheduledDate === day;
    const c = completions.get(task.id);
    return c !== undefined && dateKeyOfInstant(c.completedAt) === day;
  });
  return sortForList(result, completions);
}

export function openUndatedTasks(tasks: Task[], completions: CompletionIndex): Task[] {
  return sortForList(
    tasks.filter((t) => t.status === 'active' && t.scheduledDate === undefined && !completions.has(t.id)),
    completions,
  );
}

export function archivedTasks(tasks: Task[]): Task[] {
  return tasks.filter((t) => t.status === 'archived').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
