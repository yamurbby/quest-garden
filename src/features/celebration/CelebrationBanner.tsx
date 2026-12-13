import { useEffect, useRef } from 'react';

/** Bahçedeki yağmur/gökkuşağına eşlik eden kısa mesaj. Görev kullanımını engellemez. */
export function CelebrationBanner({ onDone }: { onDone: () => void }) {
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useEffect(() => {
    const timer = window.setTimeout(() => doneRef.current(), 9500);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <div className="celebration-banner" role="status">
      <span>Bugünün tüm görevleri tamam! Bahçeye yağmur yağıyor, çiftçi dans ediyor.</span>
      <button type="button" className="toast-close" onClick={onDone} aria-label="Kutlama mesajını kapat">
        ✕
      </button>
    </div>
  );
}
