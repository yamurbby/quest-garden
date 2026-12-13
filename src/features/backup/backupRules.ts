/**
 * Yedek dosyasının biçimi ve doğrulaması (saf fonksiyonlar).
 * Yedek, IndexedDB'deki tüm kayıtların düz bir JSON kopyasıdır.
 */
import { isValidDateKey } from '../../shared/dates';
import type { Task, TaskCompletion } from '../tasks/model';
import type { Habit } from '../habits/model';
import type { WeeklySummaryView } from '../weekly/summaryRepository';
import { isGameProgress, type GameProgress } from '../games/progressRules';

export const BACKUP_APP = 'quest-garden';
export const BACKUP_FORMAT = 1;

export interface BackupData {
  app: typeof BACKUP_APP;
  format: number;
  exportedAt: string;
  tasks: Task[];
  completions: TaskCompletion[];
  habits: Habit[];
  weeklySummaryViews: WeeklySummaryView[];
  celebrations: { date: string; shownAt: string }[];
  /** Mini oyun puanları (eski yedeklerde yoktur; o zaman mevcut puanlar korunur) */
  gameProgress?: GameProgress[];
}

export type ParseResult = { ok: true; data: BackupData } | { ok: false; error: string };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';

function isTask(v: unknown): v is Task {
  return (
    isObj(v) && isStr(v.id) && isStr(v.title) && isStr(v.createdAt) && isStr(v.updatedAt) &&
    (v.status === 'active' || v.status === 'archived') &&
    (v.scheduledDate === undefined || isValidDateKey(v.scheduledDate)) &&
    (v.habitId === undefined || isStr(v.habitId))
  );
}
function isCompletion(v: unknown): v is TaskCompletion {
  return isObj(v) && isStr(v.id) && isStr(v.taskId) && isStr(v.completedAt) && !Number.isNaN(Date.parse(v.completedAt));
}
function isHabit(v: unknown): v is Habit {
  if (!isObj(v) || !isStr(v.id) || !isStr(v.title) || !isObj(v.schedule)) return false;
  const s = v.schedule;
  const scheduleOk = s.type === 'daily' || (s.type === 'weekly' && Array.isArray(s.days) && s.days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6));
  return scheduleOk && (v.status === 'active' || v.status === 'paused');
}

export function createBackup(parts: Omit<BackupData, 'app' | 'format' | 'exportedAt'>, now = new Date()): BackupData {
  return { app: BACKUP_APP, format: BACKUP_FORMAT, exportedAt: now.toISOString(), ...parts };
}

/** Dosya içeriğini okur ve doğrular. Hatalı bir yedek, mevcut verilere hiç dokunmadan reddedilir. */
export function parseBackup(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'Dosya okunamadı. Quest Garden yedeği (.json) seçtiğinden emin ol.' };
  }
  if (!isObj(raw) || raw.app !== BACKUP_APP) return { ok: false, error: 'Bu dosya bir Quest Garden yedeği değil.' };
  if (typeof raw.format !== 'number' || raw.format > BACKUP_FORMAT) {
    return { ok: false, error: 'Bu yedek uygulamanın daha yeni bir sürümünden. Önce uygulamayı güncelle.' };
  }
  const list = (key: string) => (Array.isArray(raw[key as keyof typeof raw]) ? (raw[key as keyof typeof raw] as unknown[]) : []);
  const tasks = list('tasks');
  const completions = list('completions');
  const habits = list('habits');
  if (!tasks.every(isTask) || !completions.every(isCompletion) || !habits.every(isHabit)) {
    return { ok: false, error: 'Yedek dosyası bozuk görünüyor; içe aktarılmadı.' };
  }
  const views = list('weeklySummaryViews').filter((v): v is WeeklySummaryView => isObj(v) && isValidDateKey(v.weekStartDate) && isStr(v.viewedAt));
  const celebrations = list('celebrations').filter((v): v is { date: string; shownAt: string } => isObj(v) && isValidDateKey(v.date) && isStr(v.shownAt));
  return {
    ok: true,
    data: {
      app: BACKUP_APP,
      format: raw.format,
      exportedAt: isStr(raw.exportedAt) ? raw.exportedAt : '',
      tasks,
      completions,
      habits,
      weeklySummaryViews: views,
      celebrations,
      ...(Array.isArray(raw.gameProgress) ? { gameProgress: raw.gameProgress.filter(isGameProgress) } : {}),
    },
  };
}

export function backupFileName(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `quest-garden-yedek-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
}
