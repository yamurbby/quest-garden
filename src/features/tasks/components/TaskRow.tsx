import { formatRelativeDate, type DateKey } from '../../../shared/dates';
import type { Task } from '../model';

interface TaskRowProps {
  task: Task;
  completed: boolean;
  overdue: boolean;
  today: DateKey;
  showDate: boolean;
  /** Bu görev için odak zamanlayıcısı çalışıyor mu */
  focused?: boolean;
  onToggle: () => void;
  onOpen: () => void;
  onOverdueOptions?: () => void;
}

export function TaskRow({ task, completed, overdue, today, showDate, focused, onToggle, onOpen, onOverdueOptions }: TaskRowProps) {
  return (
    <li className={`task-row${completed ? ' is-done' : ''}${overdue ? ' is-overdue' : ''}${focused ? ' is-focused' : ''}`}>
      <label className="check">
        <input type="checkbox" checked={completed} onChange={onToggle} aria-label={`${task.title}: tamamlandı`} />
        <span className="check-box" aria-hidden="true" />
      </label>
      <button type="button" className="task-main" onClick={onOpen} aria-label={`${task.title}, düzenle`}>
        <span className="task-title">
          {task.title}
          {focused && (
            <span className="habit-badge focus-badge" title="Odaklanılıyor" aria-label="odaklanılıyor">
              ⏱
            </span>
          )}
          {task.habitId && (
            <span className="habit-badge" title="Tekrarlayan görev" aria-label="tekrarlayan görev">
              ↻
            </span>
          )}
        </span>
        {showDate && task.scheduledDate && (
          <span className={`date-chip${overdue ? ' date-chip-overdue' : ''}`}>
            {overdue ? 'Gecikti · ' : ''}
            {formatRelativeDate(task.scheduledDate, today)}
          </span>
        )}
      </button>
      {overdue && onOverdueOptions ? (
        <button type="button" className="pill-button" onClick={onOverdueOptions}>
          Seçenekler
        </button>
      ) : (
        <button type="button" className="icon-button" onClick={onOpen} aria-label={`${task.title} için seçenekler`}>
          ⋯
        </button>
      )}
    </li>
  );
}
