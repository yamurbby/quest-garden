import { useAppData } from '../../app/AppDataProvider';
import { BottomSheet } from '../../shared/components/BottomSheet';
import { sounds } from '../../shared/sound';
import { useFocus } from './FocusProvider';

/** Süre dolunca: "Tamamladın mı?" */
export function FocusDoneSheet() {
  const focus = useFocus();
  const app = useAppData();
  const done = focus.finished;
  if (!done) return null;
  const task = app.tasks.find((t) => t.id === done.taskId && t.status === 'active');
  const canComplete = task !== undefined && !app.completionIndex.has(task.id);
  const minutes = Math.round(done.durationMs / 60_000);

  return (
    <BottomSheet title="Süre doldu" onClose={focus.dismissFinished}>
      <p className="focus-done-text">
        <strong>“{done.title}”</strong> için {minutes} dakika odaklandın. Çiftçi de tarlada seninle çalıştı.
      </p>
      <div className="option-list">
        {canComplete && (
          <button
            type="button"
            className="primary-button wide"
            data-autofocus
            onClick={() => {
              sounds.complete();
              void app.toggleComplete(task);
              focus.dismissFinished();
            }}
          >
            Evet, tamamladım
          </button>
        )}
        <button type="button" className="secondary-button wide" onClick={() => focus.extend(5)}>
          5 dakika daha
        </button>
        <button type="button" className="secondary-button wide" onClick={focus.dismissFinished}>
          {canComplete ? 'Henüz değil' : 'Kapat'}
        </button>
      </div>
    </BottomSheet>
  );
}
