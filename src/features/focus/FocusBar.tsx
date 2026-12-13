import { formatClock, isPaused, progress, remainingMs } from './focusRules';
import { useFocus } from './FocusProvider';

/** Odak oturumu sürerken ekranın altında duran küçük sayaç. */
export function FocusBar() {
  const focus = useFocus();
  const s = focus.session;
  if (!s) return null;
  const paused = isPaused(s);
  const pct = Math.round(progress(s, focus.now) * 100);

  return (
    <div className="focus-bar" role="timer" aria-label={`${s.title} için odak süresi`}>
      <div className="focus-progress" style={{ ['--p' as string]: `${pct}%` }} aria-hidden="true" />
      <div className="focus-info">
        <span className="focus-label">{paused ? 'Duraklatıldı' : 'Odaklanıyorsun'}</span>
        <span className="focus-title">{s.title}</span>
      </div>
      <span className="focus-clock" aria-live="off">
        {formatClock(remainingMs(s, focus.now))}
      </span>
      <button
        type="button"
        className="focus-button"
        onClick={paused ? focus.resume : focus.pause}
        aria-label={paused ? 'Devam et' : 'Duraklat'}
      >
        {paused ? '▶' : '❚❚'}
      </button>
      <button type="button" className="focus-button focus-stop" onClick={focus.stop} aria-label="Odaklanmayı bitir">
        ✕
      </button>
    </div>
  );
}
