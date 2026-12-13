import { useAppData } from '../../app/AppDataProvider';
import { DAY_NAMES, addDays, formatLongDate, weekdayIndex } from '../../shared/dates';
import { QuickAddForm } from './components/QuickAddForm';
import { TaskList } from './components/TaskList';
import { groupForToday } from './taskRules';

/** Yarın ve daha sonraki günlere planlanmış görevler. */
export function TomorrowScreen() {
  const app = useAppData();
  const tomorrow = addDays(app.today, 1);
  const upcoming = groupForToday(app.tasks, app.completionIndex, app.today).upcoming;
  const tomorrowTasks = upcoming.filter((t) => t.scheduledDate === tomorrow);
  const later = upcoming.filter((t) => t.scheduledDate !== tomorrow);

  return (
    <div className="screen">
      <header className="screen-header">
        <p className="eyebrow">
          {DAY_NAMES[weekdayIndex(tomorrow)]} · {formatLongDate(tomorrow)}
        </p>
        <h1>Yarın</h1>
      </header>

      <QuickAddForm today={app.today} fixedDate={tomorrow} placeholder="Yarın için bir görev yaz…" onAdd={(t, d) => app.addTask(t, d)} />

      <section className="task-section" aria-label="Yarın">
        <TaskList tasks={tomorrowTasks} showDate={false} emptyText="Yarın için henüz görev yok." />
      </section>

      {later.length > 0 && (
        <section className="task-section" aria-labelledby="later-heading">
          <h2 id="later-heading" className="section-title">
            Daha sonra <span className="count">{later.length}</span>
          </h2>
          <TaskList tasks={later} />
        </section>
      )}
    </div>
  );
}
