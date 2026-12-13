import type { DateKey } from '../../shared/dates';

export type TaskStatus = 'active' | 'archived';

export interface Task {
  id: string;
  title: string;
  /** ISO zaman damgası */
  createdAt: string;
  /** Yerel takvim günü ("YYYY-MM-DD"). Tarihsiz görevlerde yoktur. */
  scheduledDate?: DateKey;
  status: TaskStatus;
  /** ISO zaman damgası */
  updatedAt: string;
  /** Bu görev bir alışkanlığın o günkü tekrarıysa alışkanlığın kimliği */
  habitId?: string;
}

/**
 * Bir görevin tamamlandığını gösteren kayıt.
 * Checkbox kaldırılınca kayıt tamamen silinir; bu yüzden görev başına en fazla bir kayıt vardır.
 */
export interface TaskCompletion {
  id: string;
  taskId: string;
  /** ISO zaman damgası */
  completedAt: string;
}
