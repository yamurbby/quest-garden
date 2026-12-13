/**
 * Haftalık istatistikler her zaman kaynak kayıtlardan (TaskCompletion) hesaplanır.
 * Ayrı bir sayaç saklanmaz; bir tamamlama geri alınınca sonuç kendiliğinden düzelir.
 */
import { DAY_NAMES, dateKeyOfInstant, isInstantInWeek, weekDays, type DateKey } from '../../shared/dates';
import type { TaskCompletion } from '../tasks/model';

export interface WeeklyStats {
  weekStart: DateKey;
  totalCompleted: number;
  /** Pazartesi'den Pazar'a 7 değer */
  completedPerDay: number[];
  /** En çok tamamlanan günün indeksi (eşitlikte ilk gün); hiç yoksa null */
  bestDayIndex: number | null;
  activeDayCount: number;
}

export function completionsInWeek(completions: TaskCompletion[], weekStart: DateKey): TaskCompletion[] {
  return completions.filter((c) => isInstantInWeek(c.completedAt, weekStart));
}

export function computeWeeklyStats(completions: TaskCompletion[], weekStart: DateKey): WeeklyStats {
  const days = weekDays(weekStart);
  const perDay = new Array(7).fill(0) as number[];
  for (const c of completionsInWeek(completions, weekStart)) {
    const i = days.indexOf(dateKeyOfInstant(c.completedAt));
    if (i >= 0) perDay[i]++;
  }
  const total = perDay.reduce((a, b) => a + b, 0);
  let best: number | null = null;
  perDay.forEach((n, i) => {
    if (n > 0 && (best === null || n > perDay[best])) best = i;
  });
  return {
    weekStart,
    totalCompleted: total,
    completedPerDay: perDay,
    bestDayIndex: best,
    activeDayCount: perDay.filter((n) => n > 0).length,
  };
}

// ---- Sabit şablonlardan motive edici mesaj ----

const TEMPLATES = {
  none: [
    'Bu hafta bahçe dinlendi. Toprak da bazen beklemeyi sever; yeni hafta yeni bir tohum.',
    'Sessiz bir hafta oldu. Küçük bir görevle başlamak her zaman yeterli.',
  ],
  few: [
    '{count} görev tamamladın. Küçük adımlar da bahçeyi yeşertir.',
    'Bu hafta {count} filiz çıktı. Sakin ve istikrarlı, tam kıvamında.',
  ],
  some: [
    '{count} görev tamamladın; en verimli günün {bestDay} oldu. Bahçen güzelce yeşerdi.',
    'Bu hafta {count} görev bitti ve {activeDays} gün bahçeyle ilgilendin. Ne güzel bir ritim.',
  ],
  many: [
    '{count} görev! Bahçen çiçek açtı. {bestDay} günü özellikle bereketliydi.',
    'Bu hafta {count} görev tamamladın. Bahçe rengârenk; kendine de biraz dinlenme payı bırak.',
  ],
};

/** Aynı hafta için hep aynı mesajı seçmek için basit, kararlı bir özet. */
function stableIndex(seed: string, length: number): number {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % length;
}

export function summaryMessage(stats: WeeklyStats): string {
  const n = stats.totalCompleted;
  const bucket = n === 0 ? TEMPLATES.none : n <= 3 ? TEMPLATES.few : n <= 9 ? TEMPLATES.some : TEMPLATES.many;
  const template = bucket[stableIndex(stats.weekStart, bucket.length)];
  return template
    .replace('{count}', String(n))
    .replace('{activeDays}', String(stats.activeDayCount))
    .replace('{bestDay}', stats.bestDayIndex === null ? '' : DAY_NAMES[stats.bestDayIndex]);
}
