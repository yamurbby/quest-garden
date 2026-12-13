/**
 * Mini oyunların kalıcı puan kaydı (saf kurallar).
 * Tek bir kayıt tutulur; bahçe süsleri toplam puandan hesaplanır.
 */
export type GameId = 'crossing' | 'match3';

export interface GameProgress {
  id: 'main';
  /** Tüm oyunlarda toplanan puan */
  totalPoints: number;
  /** Tek oyunda yapılan en yüksek puan (tüm oyunlar) */
  bestScore: number;
  /** Oyun başına rekorlar (sonradan eklendi; eski kayıtlarda yoktur) */
  bests?: Partial<Record<GameId, number>>;
  gamesPlayed: number;
  updatedAt: string;
}

export const PROGRESS_ID = 'main' as const;

export function emptyProgress(now = new Date(0)): GameProgress {
  return { id: PROGRESS_ID, totalPoints: 0, bestScore: 0, gamesPlayed: 0, updatedAt: now.toISOString() };
}

/** Bir oyunun puanını ekler. Negatif ya da geçersiz puan yok sayılır. */
export function addRun(progress: GameProgress, score: number, game: GameId, now = new Date()): GameProgress {
  const points = Number.isFinite(score) ? Math.max(0, Math.floor(score)) : 0;
  return {
    ...progress,
    totalPoints: progress.totalPoints + points,
    bestScore: Math.max(progress.bestScore, points),
    bests: { ...progress.bests, [game]: Math.max(bestFor(progress, game), points) },
    gamesPlayed: progress.gamesPlayed + 1,
    updatedAt: now.toISOString(),
  };
}

/** Bir oyunun rekoru. Eski kayıtlarda yalnızca civciv oyunu vardı; onun rekoru bestScore'dur. */
export function bestFor(progress: GameProgress, game: GameId): number {
  return progress.bests?.[game] ?? (game === 'crossing' ? progress.bestScore : 0);
}

export function isGameProgress(v: unknown): v is GameProgress {
  if (typeof v !== 'object' || v === null) return false;
  const r = v as Record<string, unknown>;
  const n = (x: unknown) => typeof x === 'number' && Number.isFinite(x) && x >= 0;
  const bestsOk = r.bests === undefined || (typeof r.bests === 'object' && r.bests !== null && Object.values(r.bests).every(n));
  return r.id === PROGRESS_ID && n(r.totalPoints) && n(r.bestScore) && n(r.gamesPlayed) && typeof r.updatedAt === 'string' && bestsOk;
}
