import { useState } from 'react';
import { useAppData } from '../../../app/AppDataProvider';
import { sounds } from '../../../shared/sound';
import { useFocus } from '../../focus/FocusProvider';
import type { Task } from '../model';
import { isOverdue } from '../taskRules';
import { OverdueSheet } from './OverdueSheet';
import { TaskEditSheet } from './TaskEditSheet';
import { TaskRow } from './TaskRow';

interface TaskListProps {
  tasks: Task[];
  showDate?: boolean;
  emptyText?: string;
}

/** Görev satırlarını ve düzenleme/gecikme panellerini yönetir. */
export function TaskList({ tasks, showDate = true, emptyText }: TaskListProps) {
  const app = useAppData();
  const focus = useFocus();
  const [open, setOpen] = useState<{ taskId: string; mode: 'edit' | 'overdue' } | null>(null);
  // Panel açıkken görev güncellenirse en güncel hali kullanılır.
  const openTask = open ? app.tasks.find((t) => t.id === open.taskId) : undefined;

  if (tasks.length === 0 && emptyText) return <p className="empty-text">{emptyText}</p>;

  return (
    <>
      <ul className="task-list">
        {tasks.map((task) => (
          <TaskRow
            key={task.id}
            task={task}
            today={app.today}
            showDate={showDate}
            completed={app.completionIndex.has(task.id)}
            overdue={isOverdue(task, app.completionIndex, app.today)}
            focused={focus.session?.taskId === task.id}
            onToggle={() => {
              if (!app.completionIndex.has(task.id)) sounds.complete();
              void app.toggleComplete(task);
            }}
            onOpen={() => setOpen({ taskId: task.id, mode: 'edit' })}
            onOverdueOptions={() => setOpen({ taskId: task.id, mode: 'overdue' })}
          />
        ))}
      </ul>
      {openTask && open?.mode === 'edit' && (
        <TaskEditSheet
          key={openTask.id}
          task={openTask}
          today={app.today}
          onRename={(title) => app.renameTask(openTask, title)}
          onSetDate={(date) => app.setTaskDate(openTask, date)}
          onArchive={() => app.archiveTask(openTask)}
          onDelete={() => app.deleteTask(openTask)}
          onClose={() => setOpen(null)}
        />
      )}
      {openTask && open?.mode === 'overdue' && (
        <OverdueSheet
          task={openTask}
          today={app.today}
          onSetDate={(date) => app.setTaskDate(openTask, date)}
          onArchive={() => app.archiveTask(openTask)}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}
