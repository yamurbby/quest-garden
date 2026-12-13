import { STORES, getAll, put, writeTransaction } from '../../database/db';
import type { Task } from '../tasks/model';
import type { Habit } from './model';

export const habitRepository = {
  getAll: () => getAll<Habit>(STORES.habits),
  save: (habit: Habit) => put(STORES.habits, habit),

  async remove(habitId: string, alsoDeleteTaskId?: string): Promise<void> {
    await writeTransaction([STORES.habits, STORES.tasks], (tx) => {
      tx.objectStore(STORES.habits).delete(habitId);
      if (alsoDeleteTaskId) tx.objectStore(STORES.tasks).delete(alsoDeleteTaskId);
    });
  },

  /** Tekrarı ve alışkanlığın "son üretilen gün" bilgisini tek işlemde yazar. */
  async saveInstance(habit: Habit, task: Task): Promise<void> {
    await writeTransaction([STORES.habits, STORES.tasks], (tx) => {
      tx.objectStore(STORES.tasks).put(task);
      tx.objectStore(STORES.habits).put(habit);
    });
  },
};
