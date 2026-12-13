import { useState } from 'react';
import { useAppData } from '../../app/AppDataProvider';
import { formatShortDate, dateKeyOfInstant } from '../../shared/dates';
import { archivedTasks } from './taskRules';

export function ArchiveScreen() {
  const app = useAppData();
  const [busyId, setBusyId] = useState<string | null>(null);
  const tasks = archivedTasks(app.tasks);

  return (
    <div className="screen">
      <header className="screen-header">
        <p className="eyebrow">Saklananlar</p>
        <h1>Arşiv</h1>
      </header>

      {tasks.length === 0 ? (
        <p className="empty-text">Arşiv boş. Arşivlediğin görevler burada durur ve istediğinde geri alınabilir.</p>
      ) : (
        <ul className="task-list">
          {tasks.map((task) => (
            <li key={task.id} className="task-row archive-row">
              <div className="task-main static">
                <span className="task-title">{task.title}</span>
                <span className="date-chip">
                  {app.completionIndex.has(task.id) ? 'Tamamlanmıştı · ' : ''}
                  Arşiv: {formatShortDate(dateKeyOfInstant(task.updatedAt))}
                </span>
              </div>
              <div className="row-actions">
                <button
                  type="button"
                  className="pill-button"
                  disabled={busyId === task.id}
                  onClick={async () => {
                    setBusyId(task.id);
                    await app.restoreTask(task);
                    setBusyId(null);
                  }}
                >
                  Geri al
                </button>
                <button
                  type="button"
                  className="pill-button pill-danger"
                  disabled={busyId === task.id}
                  aria-label={`${task.title} görevini kalıcı olarak sil`}
                  onClick={async () => {
                    setBusyId(task.id);
                    await app.deleteTask(task);
                    setBusyId(null);
                  }}
                >
                  Sil
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <p className="hint storage-note">
        Görevlerin yalnızca bu cihazda, tarayıcının yerel deposunda saklanır. Tarayıcı verilerini silersen görevler de silinir.
      </p>
    </div>
  );
}
