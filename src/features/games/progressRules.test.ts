import { describe, expect, it } from 'vitest';
import { addRun, bestFor, emptyProgress, isGameProgress } from './progressRules';

describe('oyun puan kaydı', () => {
  it('puanları toplar, rekoru ve oyun sayısını günceller', () => {
    let p = emptyProgress();
    p = addRun(p, 420, 'crossing');
    p = addRun(p, 1300, 'match3');
    p = addRun(p, 80, 'crossing');
    expect(p).toMatchObject({ totalPoints: 1800, bestScore: 1300, gamesPlayed: 3 });
    expect(bestFor(p, 'crossing')).toBe(420);
    expect(bestFor(p, 'match3')).toBe(1300);
  });

  it('geçersiz puanları yok sayar', () => {
    const p = addRun(addRun(emptyProgress(), -50, 'crossing'), Number.NaN, 'match3');
    expect(p.totalPoints).toBe(0);
    expect(p.gamesPlayed).toBe(2);
  });

  it('eski kayıtta civciv rekoru bestScore\'dan okunur', () => {
    const old = { ...emptyProgress(), bestScore: 640 };
    expect(bestFor(old, 'crossing')).toBe(640);
    expect(bestFor(old, 'match3')).toBe(0);
  });

  it('kaydı doğrular', () => {
    expect(isGameProgress({ ...emptyProgress(), bests: { match3: 5 } })).toBe(true);
    expect(isGameProgress({ ...emptyProgress(), bests: { match3: -5 } })).toBe(false);
    expect(isGameProgress(emptyProgress())).toBe(true);
    expect(isGameProgress({ ...emptyProgress(), totalPoints: -1 })).toBe(false);
    expect(isGameProgress({ id: 'baska' })).toBe(false);
    expect(isGameProgress(null)).toBe(false);
  });
});
