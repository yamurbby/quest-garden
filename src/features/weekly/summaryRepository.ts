import { STORES, getAll, put } from '../../database/db';
import type { DateKey } from '../../shared/dates';

export interface WeeklySummaryView {
  weekStartDate: DateKey;
  viewedAt: string;
}

export const summaryRepository = {
  async viewedWeekStarts(): Promise<Set<DateKey>> {
    const views = await getAll<WeeklySummaryView>(STORES.weeklySummaryViews);
    return new Set(views.map((v) => v.weekStartDate));
  },
  markViewed(weekStartDate: DateKey, now = new Date()): Promise<void> {
    return put<WeeklySummaryView>(STORES.weeklySummaryViews, { weekStartDate, viewedAt: now.toISOString() });
  },
};
