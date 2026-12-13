/**
 * Görev kullanım senaryoları: kuralları uygular ve repository'yi çağırır.
 * Her fonksiyon kaydedilen son halini döndürür; hata olursa hata fırlatır.
 */
import { createId } from '../../shared/id';
import type { DateKey } from '../../shared/dates';
import type { Task, TaskCompletion } from './model';
import { taskRepository } from './taskRepository';
import { validateTitle } from './taskRules';

export class ValidationError extends Error {}

export interface DeletedTask {
  task: Task;
  completions: TaskCompletion[];
}

export const taskService = {
  async loadAll(): Promise<{ tasks: Task[]; completions: TaskCompletion[] }> {
    const [tasks, completions] = await Promise.all([taskRepository.getAllTasks(), taskRepository.getAllCompletions()]);
    return { tasks, completions };
  },

  async createTask(rawTitle: string, scheduledDate?: DateKey, now = new Date()): Promise<Task> {
    const validation = validateTitle(rawTitle);
    if (!validation.ok) throw new ValidationError(validation.error);
    const timestamp = now.toISOString();
    const task: Task = {
      id: createId(),
      title: validation.title,
      createdAt: timestamp,
      updatedAt: timestamp,
      status: 'active',
      ...(scheduledDate ? { scheduledDate } : {}),
    };
    await taskRepository.saveTask(task);
    return task;
  },

  async renameTask(task: Task, rawTitle: string, now = new Date()): Promise<Task> {
    const validation = validateTitle(rawTitle);
    if (!validation.ok) throw new ValidationError(validation.error);
    const updated: Task = { ...task, title: validation.title, updatedAt: now.toISOString() };
    await taskRepository.saveTask(updated);
    return updated;
  },

  /** Tarihi ayarlar; `undefined` tarihi kaldırır. */
  async setScheduledDate(task: Task, date: DateKey | undefined, now = new Date()): Promise<Task> {
    const { scheduledDate: _old, ...rest } = task;
    const updated: Task = { ...rest, ...(date ? { scheduledDate: date } : {}), updatedAt: now.toISOString() };
    await taskRepository.saveTask(updated);
    return updated;
  },

  async archiveTask(task: Task, now = new Date()): Promise<Task> {
    const updated: Task = { ...task, status: 'archived', updatedAt: now.toISOString() };
    await taskRepository.saveTask(updated);
    return updated;
  },

  async restoreTask(task: Task, now = new Date()): Promise<Task> {
    const updated: Task = { ...task, status: 'active', updatedAt: now.toISOString() };
    await taskRepository.saveTask(updated);
    return updated;
  },

  async completeTask(taskId: string, now = new Date()): Promise<TaskCompletion> {
    const completion: TaskCompletion = { id: createId(), taskId, completedAt: now.toISOString() };
    await taskRepository.addCompletion(completion);
    return completion;
  },

  /** Kalıcı silme. Görev, tamamlamalarıyla birlikte gider; bahçe ve istatistikler buna göre yeniden hesaplanır. */
  async deleteTask(task: Task): Promise<DeletedTask> {
    const completions = await taskRepository.deleteTask(task.id);
    return { task, completions };
  },

  undoDelete(deleted: DeletedTask): Promise<void> {
    return taskRepository.restoreDeleted(deleted.task, deleted.completions);
  },

  uncompleteTask(taskId: string): Promise<void> {
    return taskRepository.removeCompletionsForTask(taskId);
  },
};
