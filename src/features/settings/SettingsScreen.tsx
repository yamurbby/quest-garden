import { useRef, useState } from 'react';
import { useAppData } from '../../app/AppDataProvider';
import { sounds } from '../../shared/sound';
import { backupService } from '../backup/backupService';
import { useSettings, type MotionSetting, type SoundSetting, type ThemeSetting } from './SettingsProvider';

const THEMES: { value: ThemeSetting; label: string }[] = [
  { value: 'dark', label: 'Orman' },
  { value: 'light', label: 'Gündüz' },
  { value: 'system', label: 'Sistem' },
];
const MOTIONS: { value: MotionSetting; label: string; hint: string }[] = [
  { value: 'system', label: 'Normal', hint: 'Çiftçi dolaşır, yağmur yağar, gökkuşağı çıkar.' },
  { value: 'reduce', label: 'Azaltılmış', hint: 'Bahçe sakin ve hareketsiz kalır.' },
];

const SOUNDS: { value: SoundSetting; label: string }[] = [
  { value: 'on', label: 'Açık' },
  { value: 'off', label: 'Kapalı' },
];

export function SettingsScreen() {
  const { settings, update } = useSettings();
  const app = useAppData();
  const fileRef = useRef<HTMLInputElement>(null);
  const [backupBusy, setBackupBusy] = useState(false);
  const [confirmText, setConfirmText] = useState<string | null>(null);

  const restore = async (text: string) => {
    setBackupBusy(true);
    try {
      const result = await backupService.importFromText(text);
      if (result.ok) {
        app.reloadAll();
        app.notify(`Yedek yüklendi: ${result.taskCount} görev geri geldi.`);
      } else {
        app.notify(result.error);
      }
    } catch (error) {
      console.error(error);
      app.notify('Yedek yüklenemedi. Mevcut verilerin değişmedi.');
    } finally {
      setBackupBusy(false);
      setConfirmText(null);
    }
  };
  return (
    <div className="screen">
      <header className="screen-header">
        <p className="eyebrow">Tercihler</p>
        <h1>Ayarlar</h1>
      </header>

      <section className="card stack" aria-labelledby="theme-title">
        <h2 id="theme-title" className="section-title">Tema</h2>
        <div className="segmented" role="radiogroup" aria-labelledby="theme-title">
          {THEMES.map((t) => (
            <button
              key={t.value}
              type="button"
              role="radio"
              aria-checked={settings.theme === t.value}
              className={settings.theme === t.value ? 'is-selected' : ''}
              onClick={() => update({ theme: t.value })}
            >
              {t.label}
            </button>
          ))}
        </div>
        <p className="hint theme-hint">Orman koyu yeşil, Gündüz açık renkli; Sistem cihazının ayarını izler.</p>
      </section>

      <section className="card stack" aria-labelledby="motion-title">
        <h2 id="motion-title" className="section-title">Animasyonlar</h2>
        <div className="segmented" role="radiogroup" aria-labelledby="motion-title">
          {MOTIONS.map((m) => (
            <button
              key={m.value}
              type="button"
              role="radio"
              aria-checked={settings.motion === m.value}
              className={settings.motion === m.value ? 'is-selected' : ''}
              onClick={() => update({ motion: m.value })}
            >
              {m.label}
            </button>
          ))}
        </div>
        <p className="hint">{MOTIONS.find((m) => m.value === settings.motion)?.hint}</p>
      </section>

      <section className="card stack" aria-labelledby="sound-title">
        <h2 id="sound-title" className="section-title">Sesler</h2>
        <div className="segmented" role="radiogroup" aria-labelledby="sound-title">
          {SOUNDS.map((s) => (
            <button
              key={s.value}
              type="button"
              role="radio"
              aria-checked={settings.sound === s.value}
              className={settings.sound === s.value ? 'is-selected' : ''}
              onClick={() => {
                update({ sound: s.value });
                if (s.value === 'on') setTimeout(() => sounds.complete(), 30);
              }}
            >
              {s.label}
            </button>
          ))}
        </div>
        <p className="hint">Görev işaretleyince yumuşak bir “ding”, ekimde “pıt”, kutlamada yağmur ve kuş cıvıltısı.</p>
      </section>

      <section className="card stack" aria-labelledby="backup-title">
        <h2 id="backup-title" className="section-title">Yedek</h2>
        <p className="hint">
          Görevlerin yalnızca bu cihazda duruyor. Ara sıra yedek indir; telefon değiştirirsen ya da tarayıcı verileri silinirse
          yedekten geri yükleyebilirsin.
        </p>
        <div className="button-row">
          <button
            type="button"
            className="secondary-button"
            disabled={backupBusy}
            onClick={async () => {
              try {
                await backupService.download();
                app.notify('Yedek dosyası indirildi.');
              } catch (error) {
                console.error(error);
                app.notify('Yedek oluşturulamadı.');
              }
            }}
          >
            Yedeği indir
          </button>
          <button type="button" className="secondary-button" disabled={backupBusy} onClick={() => fileRef.current?.click()}>
            Yedekten yükle
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="visually-hidden"
          aria-label="Yedek dosyası seç"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            setConfirmText(await file.text());
          }}
        />
        {confirmText !== null && (
          <div className="confirm-box" role="alertdialog" aria-label="Yedeği yükleme onayı">
            <p>
              <strong>Emin misin?</strong> Bu cihazdaki tüm görevler, alışkanlıklar ve tamamlamalar yedektekilerle
              <strong> değiştirilecek</strong>.
            </p>
            <div className="button-row">
              <button type="button" className="secondary-button" onClick={() => setConfirmText(null)}>
                Vazgeç
              </button>
              <button type="button" className="primary-button" disabled={backupBusy} onClick={() => void restore(confirmText)}>
                Evet, yükle
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="card stack" aria-labelledby="about-title">
        <h2 id="about-title" className="section-title">Hakkında</h2>
        <p>
          Quest Garden: görev tamamladıkça çiftçinin bahçene ekin ektiği sakin bir görev uygulaması. Görevlerde puan, seri ya da
          rekabet yok; her Pazartesi tarla yeniden boşalır. Mola köşesindeki oyun puanları ise bahçeye kalıcı süsler ekler.
        </p>
        <p className="hint">
          Görevlerin yalnızca bu cihazda, tarayıcının yerel deposunda saklanır. Tarayıcı verilerini silersen görevler de
          silinir.
        </p>
        <p className="credit">
          Piksel görseller: <strong>Maeve Devs</strong> — Tiny Farm RPG Asset Pack (
          <a href="https://maevedevs.itch.io/farm-rpg" target="_blank" rel="noreferrer">
            itch.io
          </a>
          )
        </p>
      </section>
    </div>
  );
}
