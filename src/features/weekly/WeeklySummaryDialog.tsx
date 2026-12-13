import { BottomSheet } from '../../shared/components/BottomSheet';
import { formatWeekRange, weekRange, type DateKey } from '../../shared/dates';
import { useAppData } from '../../app/AppDataProvider';
import { FarmGarden } from '../garden/FarmGarden';
import type { TaskCompletion } from '../tasks/model';
import { WeeklyStatsCard } from './WeeklyStatsCard';
import { computeWeeklyStats } from './weeklyStats';

interface Props {
  weekStart: DateKey;
  completions: TaskCompletion[];
  onClose: () => void;
}

/** Tamamlanan haftanın özeti; açılışta bir kez gösterilir. */
export function WeeklySummaryDialog({ weekStart, completions, onClose }: Props) {
  const stats = computeWeeklyStats(completions, weekStart);
  const { decorations } = useAppData();
  return (
    <BottomSheet title="Geçen haftanın özeti" onClose={onClose}>
      <p className="hint">{formatWeekRange(weekStart)}</p>
      <FarmGarden completions={completions} weekStart={weekStart} frozenAt={new Date(weekRange(weekStart).end.getTime() - 1)} showCaption={false} decorations={decorations} />
      <WeeklyStatsCard stats={stats} />
      <p className="hint">Tarla yeni hafta için boşaldı; çiftçi yeni ekime hazır. Eski haftalara Hafta sekmesinden bakabilirsin.</p>
      <button type="button" className="primary-button wide" onClick={onClose} data-autofocus>
        Yeni haftaya başla
      </button>
    </BottomSheet>
  );
}
