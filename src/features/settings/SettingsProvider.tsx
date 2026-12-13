/**
 * Cihaza özel görünüm tercihleri (tema, hareket). Bunlar görev verisi değil, küçük arayüz
 * tercihleri olduğu için localStorage'da tutulur; okunamazsa varsayılanlar kullanılır.
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { usePrefersReducedMotion } from '../../shared/useToday';
import { setSoundEnabled } from '../../shared/sound';

export type ThemeSetting = 'system' | 'light' | 'dark';
export type MotionSetting = 'system' | 'reduce';
export type SoundSetting = 'on' | 'off';

export interface Settings {
  theme: ThemeSetting;
  motion: MotionSetting;
  sound: SoundSetting;
}

/** Varsayılan: koyu "orman" teması. */
const DEFAULTS: Settings = { theme: 'dark', motion: 'system', sound: 'on' };
const STORAGE_KEY = 'quest-garden-settings';

function readSettings(): Settings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return {
      theme: ['system', 'light', 'dark'].includes(parsed.theme as string) ? (parsed.theme as ThemeSetting) : DEFAULTS.theme,
      motion: parsed.motion === 'reduce' ? 'reduce' : 'system',
      sound: parsed.sound === 'off' ? 'off' : 'on',
    };
  } catch {
    return DEFAULTS;
  }
}

interface SettingsContextValue {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(readSettings);

  useEffect(() => {
    setSoundEnabled(settings.sound === 'on');
    const root = document.documentElement;
    root.setAttribute('data-theme', settings.theme);
    const themeColor = getComputedStyle(root).getPropertyValue('--bg').trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themeColor || '#15302a');
    if (settings.motion === 'reduce') root.setAttribute('data-motion', 'reduce');
    else root.removeAttribute('data-motion');
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Depolama kapalıysa tercih yalnızca bu oturumda geçerli olur.
    }
  }, [settings]);

  return (
    <SettingsContext.Provider value={{ settings, update: (patch) => setSettings((s) => ({ ...s, ...patch })) }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings yalnızca SettingsProvider içinde kullanılabilir.');
  return ctx;
}

/** Sistem tercihi veya uygulama ayarı azaltılmış hareket istiyorsa true. */
export function useReducedMotion(): boolean {
  const system = usePrefersReducedMotion();
  const ctx = useContext(SettingsContext);
  return system || ctx?.settings.motion === 'reduce';
}
