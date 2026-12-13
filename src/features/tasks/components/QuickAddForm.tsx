import { useId, useRef, useState } from 'react';
import { addDays, formatRelativeDate, isValidDateKey, type DateKey } from '../../../shared/dates';
import { MAX_TITLE_LENGTH, validateTitle } from '../taskRules';
import { SchedulePicker } from '../../habits/components/SchedulePicker';
import { normalizeSchedule } from '../../habits/habitRules';
import type { HabitSchedule } from '../../habits/model';

interface QuickAddFormProps {
  today: DateKey;
  onAdd: (title: string, date: DateKey | undefined) => Promise<boolean>;
  /** Verilirse "Tekrarla" seçeneği görünür ve tekrarlayan görev (alışkanlık) eklenebilir. */
  onAddHabit?: (title: string, schedule: HabitSchedule) => Promise<boolean>;
  /** Verilirse tarih seçenekleri gizlenir ve görev bu güne eklenir (ör. Hafta ekranındaki günler). */
  fixedDate?: DateKey;
  placeholder?: string;
  autoFocus?: boolean;
}

type DateChoice = 'none' | 'today' | 'tomorrow' | 'custom' | 'repeat';

/**
 * Görev adını yazıp anında ekleme. Tarih isteğe bağlıdır: Tarihsiz / Bugün / Yarın / Başka gün.
 * Seçilen tarih bir sonraki görev için de korunur; böylece aynı güne art arda görev eklenebilir.
 */
export function QuickAddForm({ today, onAdd, onAddHabit, fixedDate, placeholder = 'Yeni bir görev yaz…', autoFocus }: QuickAddFormProps) {
  const inputId = useId();
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [choice, setChoice] = useState<DateChoice>('none');
  const [customDate, setCustomDate] = useState<string>(addDays(today, 2));
  const [schedule, setSchedule] = useState<HabitSchedule>({ type: 'daily' });
  const savingRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedDate: DateKey | undefined = fixedDate
    ? fixedDate
    : choice === 'today'
      ? today
      : choice === 'tomorrow'
        ? addDays(today, 1)
        : choice === 'custom' && isValidDateKey(customDate)
          ? customDate
          : undefined;

  const submit = async () => {
    if (savingRef.current) return; // hızlı çift dokunma / çift Enter
    const validation = validateTitle(title);
    if (!validation.ok) {
      setError(validation.error);
      return;
    }
    if (choice === 'custom' && !fixedDate && !isValidDateKey(customDate)) {
      setError('Lütfen geçerli bir tarih seç.');
      return;
    }
    const repeating = choice === 'repeat' && !fixedDate && onAddHabit;
    if (repeating && !normalizeSchedule(schedule)) {
      setError('Tekrar için en az bir gün seç.');
      return;
    }
    const submitted = title;
    savingRef.current = true;
    setSaving(true);
    const ok = repeating ? await onAddHabit(validation.title, schedule) : await onAdd(validation.title, selectedDate);
    savingRef.current = false;
    setSaving(false);
    if (ok) {
      // Kayıt sürerken yeni bir şey yazıldıysa onu silme.
      setTitle((current) => (current === submitted ? '' : current));
      setError(null);
      inputRef.current?.focus();
    }
  };

  const chips: { id: DateChoice; label: string }[] = [
    { id: 'none', label: 'Tarihsiz' },
    { id: 'today', label: 'Bugün' },
    { id: 'tomorrow', label: 'Yarın' },
    { id: 'custom', label: choice === 'custom' && isValidDateKey(customDate) ? formatRelativeDate(customDate, today) : 'Başka gün…' },
    ...(onAddHabit ? [{ id: 'repeat' as const, label: '↻ Tekrarla' }] : []),
  ];

  const remaining = MAX_TITLE_LENGTH - title.length;

  return (
    <form
      className="quick-add"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <label htmlFor={inputId} className="visually-hidden">
        Yeni görev
      </label>
      <div className="quick-add-row">
        <input
          id={inputId}
          ref={inputRef}
          type="text"
          placeholder={placeholder}
          value={title}
          maxLength={MAX_TITLE_LENGTH}
          enterKeyHint="done"
          autoComplete="off"
          autoFocus={autoFocus}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${inputId}-error` : undefined}
          onChange={(e) => {
            setTitle(e.target.value);
            if (error) setError(null);
          }}
        />
        <button type="submit" className="primary-button add-button" disabled={saving}>
          Ekle
        </button>
      </div>

      {!fixedDate && (
        <div className="quick-add-dates" role="radiogroup" aria-label="Görevin tarihi">
          {chips.map((chip) => (
            <button
              key={chip.id}
              type="button"
              role="radio"
              aria-checked={choice === chip.id}
              className={`date-option${choice === chip.id ? ' is-selected' : ''}`}
              onClick={() => setChoice(chip.id)}
            >
              {chip.label}
            </button>
          ))}
        </div>
      )}
      {!fixedDate && choice === 'custom' && (
        <label className="quick-add-custom">
          <span className="field-label">Tarih seç</span>
          <input type="date" value={customDate} min={today} onChange={(e) => setCustomDate(e.target.value)} />
        </label>
      )}

      {!fixedDate && choice === 'repeat' && onAddHabit && (
        <div className="quick-add-custom">
          <span className="field-label">Hangi günler tekrarlansın?</span>
          <SchedulePicker value={schedule} onChange={setSchedule} />
        </div>
      )}

      {error && (
        <p id={`${inputId}-error`} className="field-error">
          {error}
        </p>
      )}
      {remaining <= 20 && <p className="hint">{remaining} karakter kaldı</p>}
    </form>
  );
}
