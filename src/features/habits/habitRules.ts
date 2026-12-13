/** Alışkanlıklarla ilgili saf kurallar. */
import { SHORT_DAY_NAMES, weekdayIndex, type DateKey } from '../../shared/dates';
import type { Task } from '../tasks/model';
import type { Habit, HabitSchedule } from './model';

export const WEEKDAYS = [0, 1, 2, 3, 4];
export const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

export function isDueOn(schedule: HabitSchedule, day: DateKey): boolean {
  if (schedule.type === 'daily') return true;
  return schedule.days.includes(weekdayIndex(day));
}

/** Bugün için bir tekrar üretilmeli mi? */
export function needsInstance(habit: Habit, today: DateKey, tasks: Task[]): boolean {
  if (habit.status !== 'active') return false;
  if (!isDueOn(habit.schedule, today)) return false;
  if (habit.lastGeneratedDate !== undefined && habit.lastGeneratedDate >= today) return false;
  return !tasks.some((t) => t.habitId === habit.id && t.scheduledDate === today);
}

/** Aynı alışkanlığın aynı günkü tekrarı her zaman aynı kimliği alır (çift üretimi engeller). */
export function instanceTaskId(habitId: string, day: DateKey): string {
  return `${habitId}@${day}`;
}

/** Gün listesini temizler; 7 günün tamamı "her gün" sayılır. */
export function normalizeSchedule(schedule: HabitSchedule): HabitSchedule | null {
  if (schedule.type === 'daily') return schedule;
  const days = [...new Set(schedule.days)].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort();
  if (days.length === 0) return null;
  if (days.length === 7) return { type: 'daily' };
  return { type: 'weekly', days };
}

export function describeSchedule(schedule: HabitSchedule): string {
  if (schedule.type === 'daily') return 'Her gün';
  const days = schedule.days;
  if (days.length === 5 && WEEKDAYS.every((d) => days.includes(d))) return 'Hafta içi her gün';
  if (days.length === 2 && days.includes(5) && days.includes(6)) return 'Hafta sonları';
  return days.map((d) => SHORT_DAY_NAMES[d]).join(', ');
}
