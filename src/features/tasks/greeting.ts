/**
 * Bugün ekranındaki kısa selamlama. Sabit şablonlardan üretilir; harici servis kullanılmaz.
 */
export interface Greeting {
  title: string;
  message: string;
}

export function greetingTitle(hour: number): string {
  if (hour >= 5 && hour < 11) return 'Günaydın';
  if (hour >= 11 && hour < 17) return 'İyi günler';
  if (hour >= 17 && hour < 22) return 'İyi akşamlar';
  return 'İyi geceler';
}

const MESSAGES = {
  empty: [
    'Bugün için henüz görev yok. Küçük bir şeyle başlamaya ne dersin?',
    'Tarla seni bekliyor; aklındaki ilk işi yazarak başlayabilirsin.',
  ],
  open: [
    'Bugün {n} görev seni bekliyor. Çiftçi tohumları hazırladı.',
    '{n} görev var; acele yok, birer birer.',
    'Bugünün listesinde {n} görev duruyor. Her biri tarlaya bir ekin.',
  ],
  done: [
    'Bugünün görevleri tamam. Bahçe keyifli görünüyor.',
    'Hepsi bitti! Biraz dinlenmeyi hak ettin.',
  ],
};

function pick<T>(list: T[], seed: string): T {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return list[h % list.length];
}

/** @param openCount bugün için açık (planlı + tarihsiz) görev sayısı */
export function greetingFor(hour: number, day: string, openCount: number, plannedCount: number): Greeting {
  const title = greetingTitle(hour);
  if (openCount === 0 && plannedCount > 0) return { title, message: pick(MESSAGES.done, day) };
  if (openCount === 0) return { title, message: pick(MESSAGES.empty, day) };
  return { title, message: pick(MESSAGES.open, day).replace('{n}', String(openCount)) };
}
