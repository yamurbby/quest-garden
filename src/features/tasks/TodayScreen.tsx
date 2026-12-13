import type { ReactNode } from 'react';
import { useAppData } from '../../app/AppDataProvider';
import type { TabId } from '../../app/navigation';
import { DAY_NAMES, addDays, formatLongDate, formatRelativeDate, weekdayIndex, type DateKey } from '../../shared/dates';
import { QuickAddForm } from './components/QuickAddForm';
import { TaskList } from './components/TaskList';
import { greetingFor } from './greeting';
import { describeSchedule } from '../habits/habitRules';
import { FocusPanel } from '../focus/FocusPanel';
import { groupForToday } from './taskRules';

interface TodayScreenProps {
  /** Telefonda bahçe bu ekranın en üstünde gösterilir */
  garden?: ReactNode;
  onNavigate: (tab: TabId) => void;
}

export function TodayScreen({ garden, onNavigate }: TodayScreenProps) {
  const app = useAppData();
  const groups = groupForToday(app.tasks, app.completionIndex, app.today);
  const openToday = [...groups.today, ...groups.undated].filter((t) => !app.completionIndex.has(t.id)).length;
  const greeting = greetingFor(new Date().getHours(), app.today, openToday, groups.today.length);

  const addWithNotice = async (title: string, date: DateKey | undefined) => {
    const ok = await app.addTask(title, date);
    if (ok && date && date > app.today) {
      const where = date === addDays(app.today, 1) ? 'Yarın' : 'Hafta';
      app.notify(`“${title}” ${formatRelativeDate(date, app.today)} için eklendi. ${where} sekmesinde görebilirsin.`);
    }
    return ok;
  };

  return (
    <div className="screen">
      {garden}
      {garden && <FocusPanel />}
      <header className="screen-header today-header">
        <p className="eyebrow">
          {DAY_NAMES[weekdayIndex(app.today)]} · {formatLongDate(app.today)}
        </p>
        <h1>{greeting.title}</h1>
        <p className="greeting-message">{greeting.message}</p>
      </header>

      <QuickAddForm
        today={app.today}
        onAdd={addWithNotice}
        onAddHabit={async (title, schedule) => {
          const ok = await app.addHabit(title, schedule);
          if (ok) app.notify(`“${title}” alışkanlık olarak eklendi (${describeSchedule(schedule)}). Alışkanlıklar ekranından düzenleyebilirsin.`);
          return ok;
        }}
      />

      {groups.overdue.length > 0 && (
        <button type="button" className="overdue-card" onClick={() => onNavigate('geciken')}>
          <span>
            <strong>{groups.overdue.length} görev gecikti.</strong> Bugüne taşıyabilir, başka güne alabilir ya da öylece
            bırakabilirsin.
          </span>
          <span aria-hidden="true">›</span>
        </button>
      )}

      <section className="task-section" aria-labelledby="today-heading">
        <h2 id="today-heading" className="section-title">
          Bugün için
        </h2>
        <TaskList tasks={groups.today} showDate={false} emptyText="Bugüne planlanmış görev yok." />
      </section>

      {(groups.undated.length > 0 || groups.today.length === 0) && (
        <section className="task-section" aria-labelledby="undated-heading">
          <h2 id="undated-heading" className="section-title">
            Tarihsiz
          </h2>
          <TaskList tasks={groups.undated} emptyText="Tarihsiz görev yok." />
        </section>
      )}
    </div>
  );
}
