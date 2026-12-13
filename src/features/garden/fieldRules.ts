/**
 * Tarla kuralları (saf fonksiyonlar).
 *
 * Tarla, MEVCUT HAFTADA tamamlanan görevlerden türetilir; puan ya da sayaç saklanmaz.
 * - Her tamamlama tarlaya bir ekin ekler (tamamlanma sırasıyla, soldan sağa, önden arkaya).
 * - Ekinin türü görevin kimliğinden kararlı biçimde seçilir (aynı görev hep aynı ekin).
 * - Ekin, ekildiği andan itibaren kendi kendine büyür: aşaması tamamlanma zamanından
 *   geçen süreden hesaplanır. Böylece bahçe uygulama açık durdukça "yaşar".
 * - Tamamlama geri alınırsa ekin kaybolur; yeni haftada tarla boş başlar.
 */
import { isInstantInWeek, type DateKey } from '../../shared/dates';
import type { TaskCompletion } from '../tasks/model';

export const FIELD_COLUMNS = 7;
export const FIELD_ROWS = 3;
export const FIELD_CAPACITY = FIELD_COLUMNS * FIELD_ROWS;

/** Her aşama arasında geçen süre (saat). */
export const HOURS_PER_STAGE = 6;

export type CropKind = 'cilek' | 'pirasa' | 'patates' | 'sogan';
export const CROP_KINDS: CropKind[] = ['cilek', 'pirasa', 'patates', 'sogan'];

/** Sprite sayfasındaki aşama sayıları (0 = tohum). */
export const CROP_STAGE_COUNT: Record<CropKind, number> = { cilek: 6, pirasa: 6, patates: 7, sogan: 6 };

export const CROP_NAMES: Record<CropKind, string> = { cilek: 'çilek', pirasa: 'pırasa', patates: 'patates', sogan: 'soğan' };

export interface FieldPlant {
  taskId: string;
  plotIndex: number;
  kind: CropKind;
  /** 2 … CROP_STAGE_COUNT-1 (ekildiği anda küçük bir filiz olarak görünür) */
  stage: number;
  isMature: boolean;
  completedAt: string;
}

export interface FieldState {
  plants: FieldPlant[];
  /** Tarlaya sığmayan tamamlama sayısı */
  overflow: number;
  matureCount: number;
}

export function cropKindFor(taskId: string): CropKind {
  let h = 0;
  for (const ch of taskId) h = (h * 33 + ch.charCodeAt(0)) >>> 0;
  return CROP_KINDS[h % CROP_KINDS.length];
}

/** Ekildiği anda görünen ilk aşama (0 ve 1 tohum/çok küçük olduğu için atlanır). */
export const FIRST_VISIBLE_STAGE = 2;

export function growthStage(kind: CropKind, hoursSincePlanting: number): number {
  const last = CROP_STAGE_COUNT[kind] - 1;
  const stage = FIRST_VISIBLE_STAGE + Math.floor(Math.max(0, hoursSincePlanting) / HOURS_PER_STAGE);
  return Math.min(last, stage);
}

export function deriveField(completions: TaskCompletion[], weekStart: DateKey, now: Date): FieldState {
  const thisWeek = completions
    .filter((c) => isInstantInWeek(c.completedAt, weekStart))
    .sort((a, b) => a.completedAt.localeCompare(b.completedAt) || a.taskId.localeCompare(b.taskId));
  const plants = thisWeek.slice(0, FIELD_CAPACITY).map((c, i): FieldPlant => {
    const kind = cropKindFor(c.taskId);
    const hours = (now.getTime() - new Date(c.completedAt).getTime()) / 3_600_000;
    const stage = growthStage(kind, hours);
    return { taskId: c.taskId, plotIndex: i, kind, stage, isMature: stage === CROP_STAGE_COUNT[kind] - 1, completedAt: c.completedAt };
  });
  return {
    plants,
    overflow: Math.max(0, thisWeek.length - FIELD_CAPACITY),
    matureCount: plants.filter((p) => p.isMature).length,
  };
}

/** Bahçenin kısa durumu (erişilebilir açıklama ve alt yazı için). */
export function describeField(field: FieldState): string {
  const total = field.plants.length + field.overflow;
  if (total === 0) return 'Tarla bu hafta boş; görev tamamladıkça çiftçi ekim yapacak.';
  if (field.matureCount === 0) return `Bu hafta ${total} ekin ekildi, filizleniyorlar.`;
  return `Bu hafta ${total} ekin ekildi, ${field.matureCount} tanesi olgunlaştı.`;
}
