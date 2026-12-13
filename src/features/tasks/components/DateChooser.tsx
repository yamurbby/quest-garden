import { useState } from 'react';
import { addDays, formatRelativeDate, isValidDateKey, startOfWeek, type DateKey } from '../../../shared/dates';

interface DateChooserProps {
  today: DateKey;
  current?: DateKey;
  onChoose: (date: DateKey | undefined) => void;
  allowClear?: boolean;
}

/** Hızlı tarih düğmeleri + yerel tarih seçici. */
export function DateChooser({ today, current, onChoose, allowClear = true }: DateChooserProps) {
  const [custom, setCustom] = useState<string>(current ?? '');
  const nextMonday = addDays(startOfWeek(today), 7);
  const quick: { label: string; date: DateKey }[] = [
    { label: 'Bugün', date: today },
    { label: 'Yarın', date: addDays(today, 1) },
    { label: 'Gelecek Pazartesi', date: nextMonday },
  ];

  return (
    <div className="date-chooser">
      <div className="chip-row">
        {quick.map((q) => (
          <button
            key={q.label}
            type="button"
            className={`choice-chip${current === q.date ? ' is-selected' : ''}`}
            aria-pressed={current === q.date}
            onClick={() => onChoose(q.date)}
          >
            {q.label}
          </button>
        ))}
        {allowClear && current && (
          <button type="button" className="choice-chip" onClick={() => onChoose(undefined)}>
            Tarihi kaldır
          </button>
        )}
      </div>
      <form
        className="custom-date"
        onSubmit={(e) => {
          e.preventDefault();
          if (isValidDateKey(custom)) onChoose(custom);
        }}
      >
        <label>
          <span className="field-label">Başka bir tarih</span>
          <input type="date" value={custom} onChange={(e) => setCustom(e.target.value)} />
        </label>
        <button type="submit" className="secondary-button" disabled={!isValidDateKey(custom) || custom === current}>
          Ayarla
        </button>
      </form>
      {current && <p className="hint">Şu anki tarih: {formatRelativeDate(current, today)}</p>}
    </div>
  );
}
