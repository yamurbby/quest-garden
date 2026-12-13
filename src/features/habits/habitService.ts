import type { DateKey } from '../../shared/dates';
import { createId } from '../../shared/id';
import type { Task } from '../tasks/model';
import { ValidationError } from '../tasks/taskService';
import { validateTitle } from '../tasks/taskRules';
import { habitRepository } from './habitRepository';
import { instanceTaskId, needsInstance, normalizeSchedule } from './habitRules';
import type { Habit, HabitSchedule } from './model';

function checkSchedule(schedule: HabitSchedule): HabitSchedule {
  const normalized = normalizeSchedule(schedule);
  if (!normalized) throw new ValidationError('En az bir gün seçmelisin.');
  return normalized;
}

export const habitService = {
  loadAll: () => habitRepository.getAll(),

  async create(rawTitle: string, schedule: HabitSchedule, now = new Date()): Promise<Habit> {
    const v = validateTitle(rawTitle);
    if (!v.ok) throw new ValidationError(v.error);
    const ts = now.toISOString();
    const habit: Habit = { id: createId(), title: v.title, schedule: checkSchedule(schedule), status: 'active', createdAt: ts, updatedAt: ts };
    await habitRepository.save(habit);
    return habit;
  },

  async update(habit: Habit, changes: { title?: string; schedule?: HabitSchedule; status?: Habit['status'] }, now = new Date()): Promise<Habit> {
    let title = habit.title;
    if (changes.title !== undefined) {
      const v = validateTitle(changes.title);
      if (!v.ok) throw new ValidationError(v.error);
      title = v.title;
    }
    const updated: Habit = {
      ...habit,
      title,
      schedule: changes.schedule ? checkSchedule(changes.schedule) : habit.schedule,
      status: changes.status ?? habit.status,
      updatedAt: now.toISOString(),
    };
    await habitRepository.save(updated);
    return updated;
  },

  /** Alışkanlığı siler. Geçmiş tekrarlar (ve bahçedeki ekinleri) kalır; bugünün tamamlanmamış tekrarı da silinir. */
  remove(habit: Habit, todaysOpenInstanceId?: string): Promise<void> {
    return habitRepository.remove(habit.id, todaysOpenInstanceId);
  },

  /** Bugün için gereken tekrarları oluşturur. Oluşan görevleri ve güncellenen alışkanlıkları döndürür. */
  async ensureInstances(habits: Habit[], tasks: Task[], today: DateKey, now = new Date()): Promise<{ tasks: Task[]; habits: Habit[] }> {
    const created: Task[] = [];
    const updated: Habit[] = [];
    for (const habit of habits) {
      if (!needsInstance(habit, today, tasks)) continue;
      const ts = now.toISOString();
      const task: Task = {
        id: instanceTaskId(habit.id, today),
        title: habit.title,
        createdAt: ts,
        updatedAt: ts,
        status: 'active',
        scheduledDate: today,
        habitId: habit.id,
      };
      const nextHabit: Habit = { ...habit, lastGeneratedDate: today };
      await habitRepository.saveInstance(nextHabit, task);
      created.push(task);
      updated.push(nextHabit);
    }
    return { tasks: created, habits: updated };
  },
};
