/**
 * Odak zamanlayıcısı kuralları (saf fonksiyonlar).
 * Süre, "bitiş anı" üzerinden hesaplanır; böylece sekme arka plandayken ya da telefon
 * kilitliyken bile kalan süre doğru kalır (setInterval'ın kaçırdığı tıklar önemli değildir).
 */
export const FOCUS_DURATIONS = [15, 25, 45] as const;

export interface FocusSession {
  taskId: string;
  title: string;
  durationMs: number;
  /** Çalışırken: bitiş anı (ms). Duraklatılmışken null. */
  endsAt: number | null;
  /** Duraklatılmışken kalan süre (ms) */
  pausedRemainingMs: number | null;
}

export function startSession(taskId: string, title: string, minutes: number, now: number): FocusSession {
  const durationMs = Math.round(minutes * 60_000);
  return { taskId, title, durationMs, endsAt: now + durationMs, pausedRemainingMs: null };
}

export function remainingMs(s: FocusSession, now: number): number {
  if (s.endsAt === null) return Math.max(0, s.pausedRemainingMs ?? 0);
  return Math.max(0, s.endsAt - now);
}

export function isPaused(s: FocusSession): boolean {
  return s.endsAt === null;
}

export function isFinished(s: FocusSession, now: number): boolean {
  return remainingMs(s, now) === 0;
}

export function pauseSession(s: FocusSession, now: number): FocusSession {
  if (isPaused(s)) return s;
  return { ...s, endsAt: null, pausedRemainingMs: remainingMs(s, now) };
}

export function resumeSession(s: FocusSession, now: number): FocusSession {
  if (!isPaused(s)) return s;
  return { ...s, endsAt: now + (s.pausedRemainingMs ?? 0), pausedRemainingMs: null };
}

/** Süreye birkaç dakika ekler (ör. "5 dk daha"). */
export function extendSession(s: FocusSession, minutes: number, now: number): FocusSession {
  const extra = minutes * 60_000;
  return { ...s, durationMs: s.durationMs + extra, endsAt: now + extra, pausedRemainingMs: null };
}

/** 0 → 1 arası ilerleme */
export function progress(s: FocusSession, now: number): number {
  return s.durationMs === 0 ? 1 : 1 - remainingMs(s, now) / s.durationMs;
}

/** "24:59" biçimi (saniyeler yukarı yuvarlanır ki 0:00 yalnızca gerçekten bitince görünsün). */
export function formatClock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Kaydedilmiş oturumu doğrular (localStorage'dan okunan veri güvenilmez kabul edilir). */
export function parseSession(raw: unknown): FocusSession | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
  if (typeof r.taskId !== 'string' || typeof r.title !== 'string' || !num(r.durationMs)) return null;
  if (!(r.endsAt === null || num(r.endsAt)) || !(r.pausedRemainingMs === null || num(r.pausedRemainingMs))) return null;
  if (r.endsAt === null && r.pausedRemainingMs === null) return null;
  return r as unknown as FocusSession;
}
