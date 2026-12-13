/**
 * Tarih yardımcıları.
 *
 * Kurallar:
 * - Takvim günleri "YYYY-MM-DD" biçiminde (DateKey) ve kullanıcının YEREL saatine göre tutulur.
 * - Anlık zamanlar (completedAt vb.) ISO metni olarak saklanır ve yerel güne çevrilerek gruplanır.
 * - Gün/hafta eklerken asla 24 saatlik milisaniye eklenmez; `new Date(y, m, d + n)`
 *   kullanılır. Böylece yaz/kış saati geçişlerinde (23 veya 25 saatlik günler) hata olmaz.
 */

export type DateKey = string; // "2026-10-12"

const pad = (n: number) => String(n).padStart(2, '0');

export function toDateKey(date: Date): DateKey {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** DateKey'i yerel saatle o günün 00.00'ına çevirir. */
export function fromDateKey(key: DateKey): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function isValidDateKey(value: unknown): value is DateKey {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return toDateKey(fromDateKey(value)) === value;
}

export function addDays(key: DateKey, days: number): DateKey {
  const d = fromDateKey(key);
  return toDateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days));
}

/** Bir anın yerel takvim günü. */
export function dateKeyOfInstant(iso: string): DateKey {
  return toDateKey(new Date(iso));
}

/** Haftanın Pazartesi gününü döndürür (Pazartesi 00.00 – sonraki Pazartesi 00.00). */
export function startOfWeek(key: DateKey): DateKey {
  const d = fromDateKey(key);
  const mondayOffset = (d.getDay() + 6) % 7; // Pazartesi=0 … Pazar=6
  return addDays(key, -mondayOffset);
}

export function weekDays(weekStart: DateKey): DateKey[] {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
}

/** Haftanın yerel başlangıç ve bitiş anları: [start, end). */
export function weekRange(weekStart: DateKey): { start: Date; end: Date } {
  return { start: fromDateKey(weekStart), end: fromDateKey(addDays(weekStart, 7)) };
}

export function isInstantInWeek(iso: string, weekStart: DateKey): boolean {
  const t = new Date(iso).getTime();
  const { start, end } = weekRange(weekStart);
  return t >= start.getTime() && t < end.getTime();
}

// ---- Türkçe biçimlendirme ----

export const SHORT_DAY_NAMES = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
export const DAY_NAMES = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const SHORT_MONTHS = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

/** Pazartesi=0 … Pazar=6 */
export function weekdayIndex(key: DateKey): number {
  return (fromDateKey(key).getDay() + 6) % 7;
}

export function formatLongDate(key: DateKey): string {
  const d = fromDateKey(key);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatShortDate(key: DateKey): string {
  const d = fromDateKey(key);
  return `${d.getDate()} ${SHORT_MONTHS[d.getMonth()]}`;
}

/** Görev satırında gösterilecek kısa ve göreli tarih. */
export function formatRelativeDate(key: DateKey, today: DateKey): string {
  if (key === today) return 'Bugün';
  if (key === addDays(today, 1)) return 'Yarın';
  if (key === addDays(today, -1)) return 'Dün';
  return formatShortDate(key);
}

export function formatWeekRange(weekStart: DateKey): string {
  const s = fromDateKey(weekStart);
  const e = fromDateKey(addDays(weekStart, 6));
  if (s.getMonth() === e.getMonth()) {
    return `${s.getDate()}–${e.getDate()} ${MONTHS[e.getMonth()]} ${e.getFullYear()}`;
  }
  const sameYear = s.getFullYear() === e.getFullYear();
  return `${s.getDate()} ${MONTHS[s.getMonth()]}${sameYear ? '' : ' ' + s.getFullYear()} – ${e.getDate()} ${MONTHS[e.getMonth()]} ${e.getFullYear()}`;
}
