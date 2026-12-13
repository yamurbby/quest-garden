/**
 * Odak zamanlayıcısının durumu. Tek seferde bir oturum olabilir.
 * Oturum localStorage'da tutulur; sayfa yenilense de kaldığı yerden sürer.
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { sounds } from '../../shared/sound';
import {
  extendSession,
  formatClock,
  isFinished,
  isPaused,
  parseSession,
  pauseSession,
  remainingMs,
  resumeSession,
  startSession,
  type FocusSession,
} from './focusRules';

const STORAGE_KEY = 'quest-garden-focus';

function load(): FocusSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? parseSession(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}
function save(session: FocusSession | null) {
  try {
    if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Depolama kapalıysa oturum yalnızca bu sayfa açıkken sürer.
  }
}

interface FocusContextValue {
  session: FocusSession | null;
  /** Süresi dolmuş ve kullanıcının cevabını bekleyen oturum */
  finished: FocusSession | null;
  now: number;
  start: (taskId: string, title: string, minutes: number) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  extend: (minutes: number) => void;
  dismissFinished: () => void;
}

const FocusContext = createContext<FocusContextValue | null>(null);

export function useFocus(): FocusContextValue {
  const ctx = useContext(FocusContext);
  if (!ctx) throw new Error('useFocus yalnızca FocusProvider içinde kullanılabilir.');
  return ctx;
}

export function FocusProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<FocusSession | null>(load);
  const [finished, setFinished] = useState<FocusSession | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const baseTitle = useRef(typeof document !== 'undefined' ? document.title : 'Quest Garden');

  const update = useCallback((next: FocusSession | null) => {
    setNow(Date.now()); // ekrandaki saat yeni oturumla aynı anda güncellensin
    setSession(next);
    save(next);
  }, []);

  // Çalışırken saati ilerlet; süre dolunca zil çal ve "tamamladın mı?" sor.
  useEffect(() => {
    if (!session || isPaused(session)) return;
    const tick = () => {
      const t = Date.now();
      setNow(t);
      if (isFinished(session, t)) {
        update(null);
        setFinished(session);
        sounds.focusDone();
      }
    };
    tick();
    const timer = window.setInterval(tick, 250);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [session, update]);

  // Sekme başlığında kalan süre
  useEffect(() => {
    if (!session) {
      document.title = baseTitle.current;
      return;
    }
    document.title = `${isPaused(session) ? '⏸ ' : ''}${formatClock(remainingMs(session, now))} · ${session.title}`;
  }, [session, now]);

  const value: FocusContextValue = {
    session,
    finished,
    now,
    start: (taskId, title, minutes) => {
      setFinished(null);
      update(startSession(taskId, title, minutes, Date.now()));
    },
    pause: () => session && update(pauseSession(session, Date.now())),
    resume: () => session && update(resumeSession(session, Date.now())),
    stop: () => update(null),
    extend: (minutes) => {
      const base = finished ?? session;
      if (!base) return;
      setFinished(null);
      update(extendSession(base, minutes, Date.now()));
    },
    dismissFinished: () => setFinished(null),
  };

  return <FocusContext.Provider value={value}>{children}</FocusContext.Provider>;
}
