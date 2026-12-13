/**
 * Görev ve tamamlama kayıtlarının IndexedDB erişimi.
 * Arayüz bileşenleri bu dosyayı doğrudan kullanmaz; taskService üzerinden gelir.
 */
import { STORES, getAll, getAllByIndex, put, writeTransaction } from '../../database/db';
import type { Task, TaskCompletion } from './model';

export const taskRepository = {
  getAllTasks: () => getAll<Task>(STORES.tasks),
  getAllCompletions: () => getAll<TaskCompletion>(STORES.completions),
  saveTask: (task: Task) => put(STORES.tasks, task),

  async addCompletion(completion: TaskCompletion): Promise<void> {
    // Hızlı çift dokunmaya karşı: zaten kayıt varsa yenisini ekleme.
    const existing = await getAllByIndex<TaskCompletion>(STORES.completions, 'taskId', completion.taskId);
    if (existing.length > 0) return;
    await put(STORES.completions, completion);
  },

  /**
   * Görevi ve tamamlama kayıtlarını tek işlemde kalıcı olarak siler.
   * Silinen veriler geri alma için döndürülür.
   */
  async deleteTask(taskId: string): Promise<TaskCompletion[]> {
    const completions = await getAllByIndex<TaskCompletion>(STORES.completions, 'taskId', taskId);
    await writeTransaction([STORES.tasks, STORES.completions], (tx) => {
      tx.objectStore(STORES.tasks).delete(taskId);
      const store = tx.objectStore(STORES.completions);
      for (const c of completions) store.delete(c.id);
    });
    return completions;
  },

  /** Silinen görevi ve tamamlamalarını aynen geri yazar. */
  async restoreDeleted(task: Task, completions: TaskCompletion[]): Promise<void> {
    await writeTransaction([STORES.tasks, STORES.completions], (tx) => {
      tx.objectStore(STORES.tasks).put(task);
      const store = tx.objectStore(STORES.completions);
      for (const c of completions) store.put(c);
    });
  },

  /** Görevin tüm tamamlama kayıtlarını siler (geçmişte sayılmaz). */
  async removeCompletionsForTask(taskId: string): Promise<void> {
    const existing = await getAllByIndex<TaskCompletion>(STORES.completions, 'taskId', taskId);
    if (existing.length === 0) return;
    await writeTransaction([STORES.completions], (tx) => {
      const store = tx.objectStore(STORES.completions);
      for (const c of existing) store.delete(c.id);
    });
  },
};
