import { SHORT_DAY_NAMES } from '../../shared/dates';
import { summaryMessage, type WeeklyStats } from './weeklyStats';

export function WeeklyStatsCard({ stats }: { stats: WeeklyStats }) {
  const max = Math.max(1, ...stats.completedPerDay);
  return (
    <div className="stats-card">
      <p className="stats-total">
        <strong>{stats.totalCompleted}</strong> görev tamamlandı
      </p>
      <ol className="day-bars" aria-label="Günlere göre tamamlamalar">
        {stats.completedPerDay.map((n, i) => (
          <li key={i} aria-label={`${SHORT_DAY_NAMES[i]}: ${n}`}>
            <span className="bar-value" aria-hidden="true">{n > 0 ? n : ''}</span>
            <span className="bar-track" aria-hidden="true">
              <span className="bar-fill" style={{ height: `${(n / max) * 100}%` }} />
            </span>
            <span className="bar-label" aria-hidden="true">{SHORT_DAY_NAMES[i]}</span>
          </li>
        ))}
      </ol>
      <p className="stats-message">{summaryMessage(stats)}</p>
    </div>
  );
}
