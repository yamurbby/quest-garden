import { useState } from 'react';
import { BottomSheet } from '../../../shared/components/BottomSheet';
import type { DateKey } from '../../../shared/dates';
import type { Task } from '../model';
import { MAX_TITLE_LENGTH, validateTitle } from '../taskRules';
import { DateChooser } from './DateChooser';

interface TaskEditSheetProps {
  task: Task;
  today: DateKey;
  onRename: (title: string) => Promise<boolean>;
  onSetDate: (date: DateKey | undefined) => Promise<boolean>;
  onArchive: () => Promise<boolean>;
  onDelete: () => Promise<boolean>;
  onClose: () => void;
}

export function TaskEditSheet({ task, today, onRename, onSetDate, onArchive, onDelete, onClose }: TaskEditSheetProps) {
  const [title, setTitle] = useState(task.title);
  const [busy, setBusy] = useState(false);
  const validation = validateTitle(title);
  const changed = validation.ok && validation.title !== task.title;

  const run = async (action: () => Promise<boolean>, closeAfter: boolean) => {
    if (busy) return;
    setBusy(true);
    const ok = await action();
    setBusy(false);
    if (ok && closeAfter) onClose();
  };

  return (
    <BottomSheet title="Görevi düzenle" onClose={onClose}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (changed) void run(() => onRename(title), false);
        }}
      >
        <label>
          <span className="field-label">Görev adı</span>
          <input
            type="text"
            value={title}
            maxLength={MAX_TITLE_LENGTH}
            onChange={(e) => setTitle(e.target.value)}
            enterKeyHint="done"
          />
        </label>
        {!validation.ok && <p className="field-error">{validation.error}</p>}
        <button type="submit" className="primary-button" disabled={!changed || busy}>
          Adı kaydet
        </button>
      </form>

      {task.habitId && (
        <p className="hint">↻ Bu görev bir alışkanlığın bugünkü tekrarı. Tekrar günlerini Alışkanlıklar ekranından değiştirebilirsin.</p>
      )}

      <section className="sheet-section" aria-label="Tarih">
        <h3>Tarih</h3>
        <DateChooser today={today} current={task.scheduledDate} onChoose={(d) => void run(() => onSetDate(d), true)} />
      </section>

      <section className="sheet-section">
        <div className="button-row">
          <button type="button" className="secondary-button" disabled={busy} onClick={() => void run(onArchive, true)}>
            Arşivle
          </button>
          <button type="button" className="danger-button" disabled={busy} onClick={() => void run(onDelete, true)}>
            Sil
          </button>
        </div>
        <p className="hint">
          Arşivlenen görev Arşiv'de saklanır. Silinen görev tamamen kaldırılır (birkaç saniye “Geri al” şansın olur);
          tamamlanmışsa bahçedeki ekini de gider.
        </p>
      </section>
    </BottomSheet>
  );
}
