import type { DateKey } from '../../shared/dates';

/** Tekrar takvimi. Günler Pazartesi=0 … Pazar=6 */
export type HabitSchedule = { type: 'daily' } | { type: 'weekly'; days: number[] };

/**
 * Alışkanlık = tekrarlayan görev tanımı. Her uygun gün için o güne tarihli sıradan bir Task
 * ("tekrar") oluşturulur; tamamlama, bahçe ve istatistikler bu tekrarlar üzerinden çalışır.
 */
export interface Habit {
  id: string;
  title: string;
  schedule: HabitSchedule;
  /** Duraklatılan alışkanlık yeni tekrar üretmez */
  status: 'active' | 'paused';
  createdAt: string;
  updatedAt: string;
  /** En son hangi gün için tekrar üretildi (aynı gün iki kez üretmemek ve silineni geri getirmemek için) */
  lastGeneratedDate?: DateKey;
}
