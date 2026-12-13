import { useState } from 'react';
import { useAppData } from '../../app/AppDataProvider';
import { DAY_NAMES, addDays, formatShortDate, formatWeekRange, weekDays } from '../../shared/dates';
import { QuickAddForm } from '../tasks/components/QuickAddForm';
import { TaskList } from '../tasks/components/TaskList';
import { openUndatedTasks, tasksForDay } from '../tasks/taskRules';
import { WeeklyStatsCard } from './WeeklyStatsCard';
import { computeWeeklyStats } from './weeklyStats';

export function WeekScreen() {
  const app = useAppData();
  const [offset, setOffset] = useState(0);
  const [addingDay, setAddingDay] = useState<string | null>(null);
  const weekStart = addDays(app.currentWeekStart, offset * 7);
  const stats = computeWeeklyStats(app.completions, weekStart);
  const undated = openUndatedTasks(app.tasks, app.completionIndex);
  const label = offset === 0 ? 'Bu hafta' : offset === -1 ? 'Geçen hafta' : offset === 1 ? 'Gelecek hafta' : formatWeekRange(weekStart);

  return (
    <div className="screen">
      <header className="screen-header">
        <p className="eyebrow">{label}</p>
        <h1>Hafta</h1>
      </header>

      <nav className="week-nav" aria-label="Hafta seçimi">
        <button type="button" className="icon-button" onClick={() => setOffset((o) => o - 1)} aria-label="Önceki hafta">
          ‹
        </button>
        <span className="week-range">{formatWeekRange(weekStart)}</span>
        <button type="button" className="icon-button" onClick={() => setOffset((o) => o + 1)} aria-label="Sonraki hafta">
          ›
        </button>
      </nav>
      {offset !== 0 && (
        <button type="button" className="link-button center" onClick={() => setOffset(0)}>
          Bu haftaya dön
        </button>
      )}

      <section aria-label="Haftalık özet">
        <WeeklyStatsCard stats={stats} />
      </section>

      {weekDays(weekStart).map((day, i) => {
        const tasks = tasksForDay(app.tasks, app.completionIndex, day);
        const isToday = day === app.today;
        return (
          <section key={day} className={`task-section day-section${isToday ? ' is-today' : ''}`} aria-label={`${DAY_NAMES[i]} ${formatShortDate(day)}`}>
            <div className="day-header">
              <h2 className="section-title">
                {DAY_NAMES[i]} <span className="muted">· {formatShortDate(day)}</span>
                {isToday && <span className="today-badge">Bugün</span>}
              </h2>
              <button
                type="button"
                className="day-add"
                aria-expanded={addingDay === day}
                aria-label={`${DAY_NAMES[i]} gününe görev ekle`}
                onClick={() => setAddingDay((d) => (d === day ? null : day))}
              >
                {addingDay === day ? 'Kapat' : '+ Ekle'}
              </button>
            </div>
            {addingDay === day && (
              <QuickAddForm
                today={app.today}
                fixedDate={day}
                autoFocus
                placeholder={`${DAY_NAMES[i]} için görev…`}
                onAdd={(title, date) => app.addTask(title, date)}
              />
            )}
            <TaskList tasks={tasks} showDate={false} emptyText={addingDay === day ? undefined : 'Görev yok'} />
          </section>
        );
      })}

      {undated.length > 0 && (
        <section className="task-section" aria-labelledby="week-undated">
          <h2 id="week-undated" className="section-title">
            Tarihsiz <span className="count">{undated.length}</span>
          </h2>
          <p className="hint">Bir göreve dokunarak bu haftanın bir gününe yerleştirebilirsin.</p>
          <TaskList tasks={undated} />
        </section>
      )}
    </div>
  );
}
