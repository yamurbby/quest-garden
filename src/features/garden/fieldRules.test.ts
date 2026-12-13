import { describe, expect, it } from 'vitest';
import type { TaskCompletion } from '../tasks/model';
import { CROP_STAGE_COUNT, FIELD_CAPACITY, cropKindFor, deriveField, growthStage } from './fieldRules';

const c = (taskId: string, at: Date): TaskCompletion => ({ id: 'c' + taskId, taskId, completedAt: at.toISOString() });
const week = '2026-10-12';

describe('tarla türetme', () => {
  it('yalnızca bu haftanın tamamlamaları ekilir, sırayla parsellere', () => {
    const f = deriveField(
      [c('b', new Date(2026, 9, 13, 10)), c('a', new Date(2026, 9, 12, 9)), c('eski', new Date(2026, 9, 11, 23))],
      week,
      new Date(2026, 9, 14, 12),
    );
    expect(f.plants.map((p) => [p.taskId, p.plotIndex])).toEqual([['a', 0], ['b', 1]]);
  });

  it('ekin zamanla büyür ve olgunlaşır', () => {
    expect(growthStage('cilek', 0)).toBe(2);
    expect(growthStage('cilek', 6)).toBe(3);
    expect(growthStage('cilek', 1000)).toBe(CROP_STAGE_COUNT.cilek - 1);
    expect(growthStage('patates', 1000)).toBe(6);
  });

  it('geri alınan tamamlama tarladan çıkar; yeni hafta boş başlar', () => {
    const all = [c('a', new Date(2026, 9, 12, 9)), c('b', new Date(2026, 9, 13, 9))];
    expect(deriveField(all.slice(1), week, new Date(2026, 9, 14)).plants.map((p) => p.taskId)).toEqual(['b']);
    expect(deriveField(all, '2026-10-19', new Date(2026, 9, 19, 1)).plants).toEqual([]);
  });

  it('kapasite aşılınca taşma sayılır', () => {
    const many = Array.from({ length: FIELD_CAPACITY + 3 }, (_, i) => c('t' + i, new Date(2026, 9, 13, 8, i)));
    const f = deriveField(many, week, new Date(2026, 9, 15));
    expect(f.plants.length).toBe(FIELD_CAPACITY);
    expect(f.overflow).toBe(3);
  });

  it('ekin türü görev kimliğinden kararlı seçilir', () => {
    expect(cropKindFor('abc')).toBe(cropKindFor('abc'));
  });
});
