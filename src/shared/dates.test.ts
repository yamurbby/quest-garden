import { describe, expect, it } from 'vitest';
import { addDays, isInstantInWeek, startOfWeek, weekDays, weekRange, isValidDateKey, formatWeekRange } from './dates';

describe('tarih yardımcıları', () => {
  it('haftayı Pazartesi başlatır', () => {
    expect(startOfWeek('2026-10-12')).toBe('2026-10-12'); // Pazartesi
    expect(startOfWeek('2026-10-18')).toBe('2026-10-12'); // Pazar
    expect(startOfWeek('2026-10-19')).toBe('2026-10-19');
    expect(startOfWeek('2027-01-01')).toBe('2026-12-28'); // yıl geçişi
  });

  it('yaz/kış saati geçişinde gün eklemeyi doğru yapar', () => {
    expect(addDays('2026-10-24', 1)).toBe('2026-10-25');
    expect(addDays('2026-10-25', 1)).toBe('2026-10-26');
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
    expect(weekDays('2026-10-19')).toEqual([
      '2026-10-19', '2026-10-20', '2026-10-21', '2026-10-22', '2026-10-23', '2026-10-24', '2026-10-25',
    ]);
  });

  it('25 saatlik haftanın sınırlarını yerel saatle hesaplar', () => {
    const { start, end } = weekRange('2026-10-19');
    expect(end.getTime() - start.getTime()).toBe((7 * 24 + 1) * 3600 * 1000);
    // Pazar 23.30 yerel saat hâlâ bu haftada
    expect(isInstantInWeek(new Date(2026, 9, 25, 23, 30).toISOString(), '2026-10-19')).toBe(true);
    // Pazartesi 00.00 yeni hafta
    expect(isInstantInWeek(new Date(2026, 9, 26, 0, 0).toISOString(), '2026-10-19')).toBe(false);
    expect(isInstantInWeek(new Date(2026, 9, 26, 0, 0).toISOString(), '2026-10-26')).toBe(true);
  });

  it('geçersiz tarihleri reddeder', () => {
    expect(isValidDateKey('2026-02-30')).toBe(false);
    expect(isValidDateKey('2026-2-3')).toBe(false);
    expect(isValidDateKey('2026-02-28')).toBe(true);
  });

  it('hafta aralığını Türkçe biçimlendirir', () => {
    expect(formatWeekRange('2026-10-12')).toBe('12–18 Ekim 2026');
    expect(formatWeekRange('2026-09-28')).toBe('28 Eylül – 4 Ekim 2026');
  });
});
