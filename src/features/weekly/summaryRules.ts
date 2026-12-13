/**
 * Açılışta hangi haftalık özetin gösterileceğine karar verir.
 * - Hafta Pazartesi 00.00'da biter; o andan sonra önceki hafta "tamamlanmış" sayılır.
 * - Sadece SON tamamlanmış hafta düşünülür (birkaç hafta sonra açılsa bile).
 * - O hafta için daha önce gösterim kaydı varsa özet açılmaz.
 * - Uygulama o hafta henüz kullanılmıyorsa (o hafta bitmeden oluşturulmuş görev yoksa)
 *   boş bir özet açmanın anlamı yoktur.
 */
import { addDays, startOfWeek, weekRange, type DateKey } from '../../shared/dates';
import type { Task } from '../tasks/model';

export function lastCompletedWeekStart(today: DateKey): DateKey {
  return addDays(startOfWeek(today), -7);
}

export function weekToSummarize(
  today: DateKey,
  viewedWeekStarts: Set<DateKey>,
  tasks: Task[],
): DateKey | null {
  const week = lastCompletedWeekStart(today);
  if (viewedWeekStarts.has(week)) return null;
  const weekEnd = weekRange(week).end.getTime();
  const appWasUsed = tasks.some((t) => new Date(t.createdAt).getTime() < weekEnd);
  return appWasUsed ? week : null;
}
