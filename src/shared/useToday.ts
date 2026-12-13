import { useEffect, useState } from 'react';
import { toDateKey, type DateKey } from './dates';

/**
 * Bugünün yerel tarihini verir ve gün değiştiğinde (gece yarısı, uygulama arka plandan
 * dönünce, saat dilimi/yaz saati değişince) günceller. Böylece açık kalan uygulamada
 * hafta Pazartesi 00.00'da kendiliğinden yenilenir.
 */
export function useToday(): DateKey {
  const [today, setToday] = useState(() => toDateKey(new Date()));

  useEffect(() => {
    const check = () => setToday((prev) => {
      const next = toDateKey(new Date());
      return next === prev ? prev : next;
    });
    const timer = window.setInterval(check, 30_000);
    const onVisible = () => document.visibilityState === 'visible' && check();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', check);
    };
  }, []);

  return today;
}

/** Kullanıcı azaltılmış hareket tercih ediyor mu? */
export function usePrefersReducedMotion(): boolean {
  const query = '(prefers-reduced-motion: reduce)';
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && window.matchMedia?.(query).matches);
  useEffect(() => {
    const mql = window.matchMedia?.(query);
    if (!mql) return;
    const onChange = () => setReduced(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);
  return reduced;
}
