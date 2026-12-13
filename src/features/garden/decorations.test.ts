import { describe, expect, it } from 'vitest';
import { DECORATIONS, newlyUnlocked, nextDecorationProgress, unlockedCount, unlockedDecorations } from './decorations';

describe('bahçe süsleri', () => {
  it('her 1000 puanda bir süs açılır', () => {
    expect(unlockedCount(0)).toBe(0);
    expect(unlockedCount(999)).toBe(0);
    expect(unlockedCount(1000)).toBe(1);
    expect(unlockedCount(2500)).toBe(2);
    expect(unlockedDecorations(2500).map((d) => d.id)).toEqual(['korkuluk', 'kusEvi']);
  });

  it('süs sayısını aşmaz', () => {
    expect(unlockedCount(1_000_000)).toBe(DECORATIONS.length);
    expect(nextDecorationProgress(1_000_000)).toBeNull();
  });

  it('yeni açılanları ve bir sonrakine ilerlemeyi verir', () => {
    expect(newlyUnlocked(900, 1100).map((d) => d.id)).toEqual(['korkuluk']);
    expect(newlyUnlocked(900, 2100)).toHaveLength(2);
    expect(newlyUnlocked(1100, 1900)).toEqual([]);
    expect(nextDecorationProgress(1250)).toEqual({ next: DECORATIONS[1], have: 250, need: 1000 });
  });
});
