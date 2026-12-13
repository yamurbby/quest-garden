import { useState } from 'react';
import { useAppData } from '../../app/AppDataProvider';
import { TaskList } from './components/TaskList';
import { groupForToday } from './taskRules';

/** Tarihi geçmiş, tamamlanmamış görevler. Her biri için seçenekler satırdaki düğmededir. */
export function OverdueScreen() {
  const app = useAppData();
  const [busy, setBusy] = useState(false);
  const overdue = groupForToday(app.tasks, app.completionIndex, app.today).overdue;

  const moveAllToToday = async () => {
    setBusy(true);
    for (const task of overdue) {
      const ok = await app.setTaskDate(task, app.today);
      if (!ok) break;
    }
    setBusy(false);
  };

  return (
    <div className="screen">
      <header className="screen-header">
        <p className="eyebrow">Unutulanlar</p>
        <h1>Gecikenler</h1>
        <p className="greeting-message">
          {overdue.length === 0
            ? 'Geciken görev yok. Çiftçi rahat.'
            : 'Sorun değil, olur böyle. Her görev için “Seçenekler”e dokun: bugüne taşı, başka gün seç, açık bırak ya da arşivle.'}
        </p>
      </header>

      {overdue.length > 1 && (
        <button type="button" className="secondary-button" disabled={busy} onClick={() => void moveAllToToday()}>
          Hepsini bugüne taşı
        </button>
      )}

      <TaskList tasks={overdue} />
    </div>
  );
}
