import { STORES, getByKey, put } from '../../database/db';
import type { DateKey } from '../../shared/dates';

interface DailyCelebration {
  date: DateKey;
  shownAt: string;
}

export const celebrationRepository = {
  async wasShown(date: DateKey): Promise<boolean> {
    return (await getByKey<DailyCelebration>(STORES.celebrations, date)) !== undefined;
  },
  markShown(date: DateKey, now = new Date()): Promise<void> {
    return put<DailyCelebration>(STORES.celebrations, { date, shownAt: now.toISOString() });
  },
};
