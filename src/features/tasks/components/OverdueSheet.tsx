import { useState } from 'react';
import { BottomSheet } from '../../../shared/components/BottomSheet';
import { formatRelativeDate, type DateKey } from '../../../shared/dates';
import type { Task } from '../model';
import { DateChooser } from './DateChooser';

interface OverdueSheetProps {
  task: Task;
  today: DateKey;
  onSetDate: (date: DateKey) => Promise<boolean>;
  onArchive: () => Promise<boolean>;
  onClose: () => void;
}

/** Gecikmiş görev için dört seçenek. "Açık bırak" veriyi değiştirmez. */
export function OverdueSheet({ task, today, onSetDate, onArchive, onClose }: OverdueSheetProps) {
  const [choosingDate, setChoosingDate] = useState(false);
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<boolean>) => {
    if (busy) return;
    setBusy(true);
    const ok = await action();
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <BottomSheet title="Gecikmiş görev" onClose={onClose}>
      <p className="sheet-task-title">{task.title}</p>
      <p className="hint">Planlanan tarih: {formatRelativeDate(task.scheduledDate!, today)}. Sorun değil, nasıl devam edelim?</p>
      {choosingDate ? (
        <DateChooser today={today} allowClear={false} onChoose={(d) => d && void run(() => onSetDate(d))} />
      ) : (
        <div className="option-list">
          <button type="button" className="option-button" disabled={busy} onClick={() => void run(() => onSetDate(today))}>
            <strong>Bugüne taşı</strong>
            <span>Görev bugünün listesine geçer.</span>
          </button>
          <button type="button" className="option-button" disabled={busy} onClick={() => setChoosingDate(true)}>
            <strong>Başka tarih seç</strong>
            <span>Daha uygun bir gün belirle.</span>
          </button>
          <button type="button" className="option-button" disabled={busy} onClick={onClose}>
            <strong>Açık bırak</strong>
            <span>Hiçbir şey değişmez; görev olduğu gibi kalır.</span>
          </button>
          <button type="button" className="option-button option-muted" disabled={busy} onClick={() => void run(onArchive)}>
            <strong>Arşivle</strong>
            <span>Listeden kaldır, Arşiv'den geri alınabilir.</span>
          </button>
        </div>
      )}
    </BottomSheet>
  );
}
