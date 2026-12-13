/**
 * Bahçe süsleri (saf kurallar). Mini oyunlarda toplanan her 1000 puan bahçeye kalıcı bir süs ekler.
 * Süsler görevlerden türetilen tarlayı etkilemez ve haftalık sıfırlamada kaybolmaz.
 * Hangi süslerin açık olduğu saklanmaz; toplam puandan hesaplanır.
 */
export type DecorationId =
  | 'korkuluk'
  | 'kusEvi'
  | 'golet'
  | 'kovan'
  | 'kulube'
  | 'fener'
  | 'elArabasi'
  | 'tarh';

export interface Decoration {
  id: DecorationId;
  name: string;
}

/** Açılma sırasıyla. */
export const DECORATIONS: readonly Decoration[] = [
  { id: 'korkuluk', name: 'Korkuluk' },
  { id: 'kusEvi', name: 'Kuş evi' },
  { id: 'golet', name: 'Ördekli gölet' },
  { id: 'kovan', name: 'Arı kovanı' },
  { id: 'kulube', name: 'Köpek kulübesi' },
  { id: 'fener', name: 'Bahçe feneri' },
  { id: 'elArabasi', name: 'El arabası' },
  { id: 'tarh', name: 'Çiçek tarhı' },
];

export const POINTS_PER_DECORATION = 1000;

export function unlockedCount(totalPoints: number): number {
  return Math.min(DECORATIONS.length, Math.max(0, Math.floor(totalPoints / POINTS_PER_DECORATION)));
}

export function unlockedDecorations(totalPoints: number): Decoration[] {
  return DECORATIONS.slice(0, unlockedCount(totalPoints));
}

/** Puan eklenince yeni açılan süsler. */
export function newlyUnlocked(before: number, after: number): Decoration[] {
  return DECORATIONS.slice(unlockedCount(before), unlockedCount(after));
}

/** Bir sonraki süse ilerleme; tüm süsler açıldıysa null. */
export function nextDecorationProgress(totalPoints: number): { next: Decoration; have: number; need: number } | null {
  const count = unlockedCount(totalPoints);
  if (count >= DECORATIONS.length) return null;
  return { next: DECORATIONS[count], have: Math.max(0, totalPoints) - count * POINTS_PER_DECORATION, need: POINTS_PER_DECORATION };
}
