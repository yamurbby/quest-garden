export type TabId = 'bugun' | 'yarin' | 'hafta' | 'geciken' | 'aliskanlik' | 'mola' | 'arsiv' | 'ayarlar';

export const TAB_IDS: TabId[] = ['bugun', 'yarin', 'hafta', 'geciken', 'aliskanlik', 'mola', 'arsiv', 'ayarlar'];

export const TABS: { id: TabId; label: string; icon: string }[] = [
  { id: 'bugun', label: 'Bugün', icon: '✿' },
  { id: 'yarin', label: 'Yarın', icon: '☀' },
  { id: 'hafta', label: 'Hafta', icon: '▦' },
  { id: 'geciken', label: 'Gecikenler', icon: '⏳' },
  { id: 'aliskanlik', label: 'Alışkanlıklar', icon: '↻' },
  { id: 'mola', label: 'Mola köşesi', icon: '◆' },
  { id: 'arsiv', label: 'Arşiv', icon: '▤' },
  { id: 'ayarlar', label: 'Ayarlar', icon: '⚙' },
];
