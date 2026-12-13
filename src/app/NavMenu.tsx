import { useState } from 'react';
import { BottomSheet } from '../shared/components/BottomSheet';
import { TABS, type TabId } from './navigation';

interface NavMenuProps {
  active: TabId;
  overdueCount: number;
  onChange: (tab: TabId) => void;
}

function Badge({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <span className="nav-badge" aria-label={`${count} geciken görev`}>
      {count}
    </span>
  );
}

/** Masaüstünde sağdaki dikey menü. */
export function SideNav({ active, overdueCount, onChange }: NavMenuProps) {
  return (
    <nav className="side-nav" aria-label="Ana menü">
      <p className="brand"><span aria-hidden="true">✿</span> Quest Garden</p>
      {TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          className={`side-item${active === tab.id ? ' is-active' : ''}`}
          aria-current={active === tab.id ? 'page' : undefined}
          onClick={() => onChange(tab.id)}
        >
          <span className="nav-icon" aria-hidden="true">{tab.icon}</span>
          <span className="side-label">{tab.label}</span>
          {tab.id === 'geciken' && <Badge count={overdueCount} />}
        </button>
      ))}
    </nav>
  );
}

const MOBILE_MAIN: TabId[] = ['bugun', 'yarin', 'hafta', 'geciken', 'mola'];
const SHORT_LABELS: Partial<Record<TabId, string>> = { geciken: 'Geciken', mola: 'Mola' };

/** Telefonda alttaki menü: beş ana sekme + "Diğer" (Alışkanlıklar, Arşiv, Ayarlar). */
export function BottomNav({ active, overdueCount, onChange }: NavMenuProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const moreActive = !MOBILE_MAIN.includes(active);
  return (
    <>
      <nav className="bottom-nav" aria-label="Ana menü">
        {TABS.filter((t) => MOBILE_MAIN.includes(t.id)).map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`nav-item${active === tab.id ? ' is-active' : ''}`}
            aria-current={active === tab.id ? 'page' : undefined}
            onClick={() => onChange(tab.id)}
          >
            <span className="nav-icon" aria-hidden="true">{tab.icon}</span>
            <span>{SHORT_LABELS[tab.id] ?? tab.label}</span>
            {tab.id === 'geciken' && <Badge count={overdueCount} />}
          </button>
        ))}
        <button
          type="button"
          className={`nav-item${moreActive ? ' is-active' : ''}`}
          aria-haspopup="dialog"
          onClick={() => setMoreOpen(true)}
        >
          <span className="nav-icon" aria-hidden="true">☰</span>
          <span>Diğer</span>
        </button>
      </nav>
      {moreOpen && (
        <BottomSheet title="Diğer" onClose={() => setMoreOpen(false)}>
          <div className="option-list">
            {TABS.filter((t) => !MOBILE_MAIN.includes(t.id)).map((tab) => (
              <button
                key={tab.id}
                type="button"
                className="option-button"
                onClick={() => {
                  setMoreOpen(false);
                  onChange(tab.id);
                }}
              >
                <strong>
                  {tab.icon} {tab.label}
                </strong>
              </button>
            ))}
          </div>
        </BottomSheet>
      )}
    </>
  );
}
