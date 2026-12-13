import { useEffect, useState } from 'react';
import { useAppData } from '../../app/AppDataProvider';
import { groupForToday } from '../tasks/taskRules';
import { FOCUS_DURATIONS, formatClock, isPaused, progress, remainingMs } from './focusRules';
import { useFocus } from './FocusProvider';

/**
 * Bugün ekranında, görev ekleme çubuğunun altındaki odak kartı.
 * Kapalıyken tek satırlık bir düğmedir; açılınca görev ve süre seçilip başlatılır.
 * Oturum sürerken aynı kart büyük bir sayaca dönüşür.
 */
export function FocusPanel() {
  const app = useAppData();
  const focus = useFocus();
  const [open, setOpen] = useState(false);
  const [minutes, setMinutes] = useState<number>(25);
  const groups = groupForToday(app.tasks, app.completionIndex, app.today);
  const candidates = [...groups.today, ...groups.undated, ...groups.overdue].filter((t) => !app.completionIndex.has(t.id));
  const [taskId, setTaskId] = useState<string>('');
  const selected = candidates.find((t) => t.id === taskId) ?? candidates[0];

  // Seçili görev listeden kalkarsa (tamamlandı/silindi) ilk uygun göreve geç.
  useEffect(() => {
    if (taskId && !candidates.some((t) => t.id === taskId)) setTaskId('');
  }, [candidates, taskId]);

  const s = focus.session;
  if (s) {
    const paused = isPaused(s);
    const pct = Math.round(progress(s, focus.now) * 100);
    return (
      <section className="focus-panel is-running" role="timer" aria-label={`${s.title} için odak süresi`}>
        <div className="focus-progress" style={{ ['--p' as string]: `${pct}%` }} aria-hidden="true" />
        <div className="focus-panel-row">
          <div className="focus-info">
            <span className="focus-label">{paused ? '⏸ Duraklatıldı' : '⏱ Odaklanıyorsun'}</span>
            <span className="focus-title">{s.title}</span>
          </div>
          <span className="focus-clock focus-clock-big">{formatClock(remainingMs(s, focus.now))}</span>
        </div>
        <div className="button-row">
          <button type="button" className="primary-button" onClick={paused ? focus.resume : focus.pause}>
            {paused ? 'Devam et' : 'Duraklat'}
          </button>
          <button type="button" className="secondary-button" onClick={focus.stop}>
            Bitir
          </button>
        </div>
      </section>
    );
  }

  if (!open) {
    return (
      <button type="button" className="focus-panel focus-panel-closed" onClick={() => setOpen(true)} aria-expanded="false">
        <span className="focus-panel-icon" aria-hidden="true">⏱</span>
        <span className="focus-info">
          <span className="focus-title">Odaklan</span>
          <span className="focus-sub">Bir görev seç, süreyi başlat; çiftçi de seninle çalışsın.</span>
        </span>
        <span aria-hidden="true" className="focus-chevron">▾</span>
      </button>
    );
  }

  return (
    <section className="focus-panel" aria-labelledby="focus-panel-title">
      <div className="focus-panel-row">
        <h2 id="focus-panel-title" className="section-title">⏱ Odaklan</h2>
        <button type="button" className="icon-button" onClick={() => setOpen(false)} aria-label="Odaklan bölümünü kapat">
          ▴
        </button>
      </div>
      {candidates.length === 0 ? (
        <p className="hint">Odaklanmak için önce bugüne bir görev ekle.</p>
      ) : (
        <>
          <label>
            <span className="field-label">Hangi görev?</span>
            <select className="focus-select" value={selected?.id ?? ''} onChange={(e) => setTaskId(e.target.value)}>
              {candidates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </label>
          <div>
            <span className="field-label">Ne kadar?</span>
            <div className="chip-row" role="radiogroup" aria-label="Odak süresi">
              {FOCUS_DURATIONS.map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={minutes === m}
                  className={`choice-chip${minutes === m ? ' is-selected' : ''}`}
                  onClick={() => setMinutes(m)}
                >
                  {m} dk
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            className="primary-button wide"
            disabled={!selected}
            onClick={() => {
              if (!selected) return;
              focus.start(selected.id, selected.title, minutes);
              setOpen(false);
            }}
          >
            Başlat
          </button>
        </>
      )}
    </section>
  );
}
