import { useEffect, useState } from 'react';
import { Toast } from '../shared/components/Toast';
import { DESKTOP_QUERY, useMediaQuery } from '../shared/useMediaQuery';
import { CelebrationBanner } from '../features/celebration/CelebrationBanner';
import { FarmGarden } from '../features/garden/FarmGarden';
import { SettingsScreen } from '../features/settings/SettingsScreen';
import { HabitsScreen } from '../features/habits/HabitsScreen';
import { BreakScreen } from '../features/games/BreakScreen';
import { FocusBar } from '../features/focus/FocusBar';
import { FocusPanel } from '../features/focus/FocusPanel';
import { FocusDoneSheet } from '../features/focus/FocusDoneSheet';
import { useFocus } from '../features/focus/FocusProvider';
import { isPaused } from '../features/focus/focusRules';
import { ArchiveScreen } from '../features/tasks/ArchiveScreen';
import { OverdueScreen } from '../features/tasks/OverdueScreen';
import { TodayScreen } from '../features/tasks/TodayScreen';
import { TomorrowScreen } from '../features/tasks/TomorrowScreen';
import { groupForToday } from '../features/tasks/taskRules';
import { WeekScreen } from '../features/weekly/WeekScreen';
import { WeeklyStatsCard } from '../features/weekly/WeeklyStatsCard';
import { computeWeeklyStats } from '../features/weekly/weeklyStats';
import { WeeklySummaryDialog } from '../features/weekly/WeeklySummaryDialog';
import { useAppData } from './AppDataProvider';
import { BottomNav, SideNav } from './NavMenu';
import { TAB_IDS, type TabId } from './navigation';

function tabFromHash(): TabId {
  const hash = window.location.hash.replace('#', '') as TabId;
  return TAB_IDS.includes(hash) ? hash : 'bugun';
}

/** Mobil klavye açıkken alt menüyü gizleyerek alan kazandırır. */
function useKeyboardAwareBody() {
  useEffect(() => {
    const isTextField = (el: EventTarget | null) =>
      el instanceof HTMLInputElement && ['text', 'date', 'search'].includes(el.type);
    let timer = 0;
    const onFocusIn = (e: FocusEvent) => {
      if (!isTextField(e.target)) return;
      window.clearTimeout(timer);
      document.body.classList.add('keyboard-open');
    };
    // Menüyü hemen geri getirme: aksi halde dokunulan satırın yerine menü belirir
    // ve dokunuş menüye gider. Dokunuş bittikten sonra, hâlâ yazı alanında değilsek göster.
    const onFocusOut = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (!isTextField(document.activeElement)) document.body.classList.remove('keyboard-open');
      }, 350);
    };
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, []);
}

export function App() {
  const app = useAppData();
  const focus = useFocus();
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const [tab, setTab] = useState<TabId>(tabFromHash);
  useKeyboardAwareBody();

  useEffect(() => {
    const onHash = () => setTab(tabFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const changeTab = (next: TabId) => {
    setTab(next);
    history.replaceState(null, '', `#${next}`);
    window.scrollTo({ top: 0 });
  };

  if (app.loadState === 'loading') {
    return <div className="app-state" role="status">Bahçe hazırlanıyor…</div>;
  }

  if (app.loadState === 'error') {
    return (
      <div className="app-state" role="alert">
        <h1>Veriler açılamadı</h1>
        <p>{app.loadError}</p>
        <p className="hint">Gizli pencerede veya depolaması kapalı bir tarayıcıda olabilirsin.</p>
        <button type="button" className="primary-button" onClick={app.retryLoad}>
          Tekrar dene
        </button>
      </div>
    );
  }

  const overdueCount = groupForToday(app.tasks, app.completionIndex, app.today).overdue.length;
  const garden = (
    <FarmGarden
      completions={app.completions}
      weekStart={app.currentWeekStart}
      resting={overdueCount > 0}
      celebrating={app.celebrationVisible}
      working={focus.session !== null && !isPaused(focus.session)}
      decorations={app.decorations}
    />
  );

  return (
    <div className="app-shell">
      {isDesktop && (
        <aside className="garden-panel" aria-label="Bahçe">
          {garden}
          <FocusPanel />
          <section className="panel-stats" aria-label="Bu haftanın özeti">
            <h2 className="section-title">Bu hafta</h2>
            <WeeklyStatsCard stats={computeWeeklyStats(app.completions, app.currentWeekStart)} />
          </section>
        </aside>
      )}
      <main className="app-main">
        {tab === 'bugun' && <TodayScreen garden={isDesktop ? undefined : garden} onNavigate={changeTab} />}
        {tab === 'yarin' && <TomorrowScreen />}
        {tab === 'hafta' && <WeekScreen />}
        {tab === 'geciken' && <OverdueScreen />}
        {tab === 'aliskanlik' && <HabitsScreen />}
        {tab === 'mola' && <BreakScreen />}
        {tab === 'arsiv' && <ArchiveScreen />}
        {tab === 'ayarlar' && <SettingsScreen />}
        {tab !== 'bugun' && !isDesktop && <FocusBar />}
      </main>
      {isDesktop ? (
        <SideNav active={tab} overdueCount={overdueCount} onChange={changeTab} />
      ) : (
        <BottomNav active={tab} overdueCount={overdueCount} onChange={changeTab} />
      )}

      <div className="toast-region" aria-live="polite">
        {app.notice && <Toast key={app.notice.id} {...app.notice} onDismiss={app.dismissNotice} />}
      </div>
      {app.celebrationVisible && <CelebrationBanner onDone={app.dismissCelebration} />}
      <FocusDoneSheet />
      {app.summaryWeekStart && (
        <WeeklySummaryDialog weekStart={app.summaryWeekStart} completions={app.completions} onClose={app.dismissSummary} />
      )}
    </div>
  );
}
