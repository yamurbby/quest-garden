import { useState } from 'react';
import { useAppData } from '../../app/AppDataProvider';
import { BottomSheet } from '../../shared/components/BottomSheet';
import { MAX_TITLE_LENGTH } from '../tasks/taskRules';
import { SchedulePicker } from './components/SchedulePicker';
import { describeSchedule } from './habitRules';
import type { Habit, HabitSchedule } from './model';

/** Tekrarlayan görevlerin (alışkanlıkların) listesi ve yönetimi. */
export function HabitsScreen() {
  const app = useAppData();
  const [title, setTitle] = useState('');
  const [schedule, setSchedule] = useState<HabitSchedule>({ type: 'daily' });
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = app.habits.find((h) => h.id === editingId);
  const habits = [...app.habits].sort((a, b) => (a.status === b.status ? a.createdAt.localeCompare(b.createdAt) : a.status === 'active' ? -1 : 1));

  return (
    <div className="screen">
      <header className="screen-header">
        <p className="eyebrow">Tekrarlayan görevler</p>
        <h1>Alışkanlıklar</h1>
        <p className="greeting-message">
          Seçtiğin günlerde görev kendiliğinden “Bugün için” listene gelir. Kaçırılan gün birikmez, gecikmiş sayılmaz.
        </p>
      </header>

      <form
        className="card stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (saving) return;
          setSaving(true);
          const ok = await app.addHabit(title, schedule);
          setSaving(false);
          if (ok) setTitle('');
        }}
      >
        <label>
          <span className="field-label">Yeni alışkanlık</span>
          <input type="text" value={title} maxLength={MAX_TITLE_LENGTH} placeholder="ör. Su iç, 10 dk yürüyüş…" onChange={(e) => setTitle(e.target.value)} />
        </label>
        <SchedulePicker value={schedule} onChange={setSchedule} />
        <button type="submit" className="primary-button" disabled={saving}>
          Alışkanlık ekle
        </button>
      </form>

      {habits.length === 0 ? (
        <p className="empty-text">Henüz alışkanlık yok. Her gün ya da belirli günlerde tekrarlanan şeyleri buraya ekleyebilirsin.</p>
      ) : (
        <ul className="task-list">
          {habits.map((h) => (
            <li key={h.id} className={`task-row habit-row${h.status === 'paused' ? ' is-done' : ''}`}>
              <span className="habit-icon" aria-hidden="true">↻</span>
              <button type="button" className="task-main" onClick={() => setEditingId(h.id)} aria-label={`${h.title}, alışkanlığı düzenle`}>
                <span className="task-title">{h.title}</span>
                <span className="date-chip">
                  {describeSchedule(h.schedule)}
                  {h.status === 'paused' ? ' · duraklatıldı' : ''}
                </span>
              </button>
              <button type="button" className="icon-button" onClick={() => setEditingId(h.id)} aria-label={`${h.title} için seçenekler`}>
                ⋯
              </button>
            </li>
          ))}
        </ul>
      )}

      {editing && <HabitEditSheet key={editing.id} habit={editing} onClose={() => setEditingId(null)} />}
    </div>
  );
}

function HabitEditSheet({ habit, onClose }: { habit: Habit; onClose: () => void }) {
  const app = useAppData();
  const [title, setTitle] = useState(habit.title);
  const [schedule, setSchedule] = useState<HabitSchedule>(habit.schedule);
  const [busy, setBusy] = useState(false);
  const run = async (action: () => Promise<boolean>) => {
    if (busy) return;
    setBusy(true);
    const ok = await action();
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <BottomSheet title="Alışkanlığı düzenle" onClose={onClose}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          void run(() => app.updateHabit(habit, { title, schedule }));
        }}
      >
        <label>
          <span className="field-label">Ad</span>
          <input type="text" value={title} maxLength={MAX_TITLE_LENGTH} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <span className="field-label">Günler</span>
        <SchedulePicker value={schedule} onChange={setSchedule} />
        <button type="submit" className="primary-button" disabled={busy}>
          Kaydet
        </button>
        <p className="hint">Değişiklikler bir sonraki tekrardan itibaren geçerli olur; bugünkü görev olduğu gibi kalır.</p>
      </form>
      <section className="sheet-section">
        <div className="button-row">
          <button
            type="button"
            className="secondary-button"
            disabled={busy}
            onClick={() => void run(() => app.updateHabit(habit, { status: habit.status === 'active' ? 'paused' : 'active' }))}
          >
            {habit.status === 'active' ? 'Duraklat' : 'Devam ettir'}
          </button>
          <button type="button" className="danger-button" disabled={busy} onClick={() => void run(() => app.deleteHabit(habit))}>
            Sil
          </button>
        </div>
        <p className="hint">Silince yeni tekrar gelmez. Geçmişte tamamladıkların ve bahçedeki ekinleri yerinde kalır.</p>
      </section>
    </BottomSheet>
  );
}
