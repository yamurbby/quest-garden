import { describe, expect, it } from 'vitest';
import { extendSession, formatClock, isFinished, parseSession, pauseSession, progress, remainingMs, resumeSession, startSession } from './focusRules';

describe('odak zamanlayıcısı', () => {
  const t0 = 1_000_000;
  it('geri sayar ve biter', () => {
    const s = startSession('t', 'Kitap oku', 25, t0);
    expect(remainingMs(s, t0)).toBe(25 * 60_000);
    expect(remainingMs(s, t0 + 60_000)).toBe(24 * 60_000);
    expect(isFinished(s, t0 + 25 * 60_000)).toBe(true);
    expect(remainingMs(s, t0 + 99 * 60_000)).toBe(0);
    expect(progress(s, t0 + 12.5 * 60_000)).toBeCloseTo(0.5);
  });
  it('duraklatınca süre durur, devam edince kaldığı yerden sürer', () => {
    const s = startSession('t', 'x', 15, t0);
    const paused = pauseSession(s, t0 + 5 * 60_000);
    expect(remainingMs(paused, t0 + 50 * 60_000)).toBe(10 * 60_000);
    const resumed = resumeSession(paused, t0 + 60 * 60_000);
    expect(remainingMs(resumed, t0 + 61 * 60_000)).toBe(9 * 60_000);
  });
  it('süre uzatılabilir', () => {
    const s = startSession('t', 'x', 15, t0);
    const more = extendSession(s, 5, t0 + 15 * 60_000);
    expect(remainingMs(more, t0 + 15 * 60_000)).toBe(5 * 60_000);
  });
  it('saati biçimlendirir', () => {
    expect(formatClock(25 * 60_000)).toBe('25:00');
    expect(formatClock(59_001)).toBe('1:00');
    expect(formatClock(9_000)).toBe('0:09');
    expect(formatClock(0)).toBe('0:00');
  });
  it('bozuk kayıtları reddeder', () => {
    expect(parseSession(null)).toBeNull();
    expect(parseSession({ taskId: 1 })).toBeNull();
    expect(parseSession({ taskId: 't', title: 'x', durationMs: 1, endsAt: null, pausedRemainingMs: null })).toBeNull();
    expect(parseSession(startSession('t', 'x', 15, t0))).not.toBeNull();
  });
});
