import { SHORT_DAY_NAMES } from '../../../shared/dates';
import { EVERY_DAY, WEEKDAYS } from '../habitRules';
import type { HabitSchedule } from '../model';

interface SchedulePickerProps {
  value: HabitSchedule;
  onChange: (schedule: HabitSchedule) => void;
}

function daysOf(s: HabitSchedule): number[] {
  return s.type === 'daily' ? EVERY_DAY : s.days;
}

const PRESETS: { label: string; days: number[] }[] = [
  { label: 'Her gün', days: EVERY_DAY },
  { label: 'Hafta içi', days: WEEKDAYS },
  { label: 'Hafta sonu', days: [5, 6] },
];

/** Tekrar günlerini seçme: hazır seçenekler + tek tek gün düğmeleri. */
export function SchedulePicker({ value, onChange }: SchedulePickerProps) {
  const days = daysOf(value);
  const set = (next: number[]) => onChange(next.length === 7 ? { type: 'daily' } : { type: 'weekly', days: [...next].sort() });
  const same = (a: number[], b: number[]) => a.length === b.length && a.every((d) => b.includes(d));

  return (
    <div className="schedule-picker">
      <div className="quick-add-dates" role="group" aria-label="Hazır tekrar seçenekleri">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            className={`date-option${same(days, p.days) ? ' is-selected' : ''}`}
            aria-pressed={same(days, p.days)}
            onClick={() => set(p.days)}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="day-toggles" role="group" aria-label="Tekrar günleri">
        {SHORT_DAY_NAMES.map((name, i) => {
          const on = days.includes(i);
          return (
            <button
              key={name}
              type="button"
              className={`day-toggle${on ? ' is-on' : ''}`}
              aria-pressed={on}
              onClick={() => set(on ? days.filter((d) => d !== i) : [...days, i])}
            >
              {name}
            </button>
          );
        })}
      </div>
    </div>
  );
}
