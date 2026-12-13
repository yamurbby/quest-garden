import { useEffect, useMemo, useRef, useState } from 'react';
import type { DateKey } from '../../shared/dates';
import { useReducedMotion } from '../settings/SettingsProvider';
import type { TaskCompletion } from '../tasks/model';
import { loadFarmImages, type FarmImages } from './farmAssets';
import { FarmWorld, SCENE_H, SCENE_W } from './farmWorld';
import { sounds } from '../../shared/sound';
import { describeField, deriveField } from './fieldRules';
import type { DecorationId } from './decorations';

interface FarmGardenProps {
  completions: TaskCompletion[];
  weekStart: DateKey;
  /** Dünden kalan görev varsa çiftçi bankta dalgın oturur */
  resting?: boolean;
  /** true olduğu an yağmur → gökkuşağı → dans başlar */
  celebrating?: boolean;
  /** Odak zamanlayıcısı çalışıyorsa çiftçi tarlada çalışır */
  working?: boolean;
  /** Verilirse sahne bu anda donmuş olarak çizilir (ör. geçmiş hafta özeti) */
  frozenAt?: Date;
  showCaption?: boolean;
  /** Mini oyun puanlarıyla açılan süsler */
  decorations?: DecorationId[];
}

const NO_DECORATIONS: DecorationId[] = [];

/** Görev tamamladıkça çiftçinin ekim yaptığı, kendi kendine yaşayan piksel bahçe. */
export function FarmGarden({ completions, weekStart, resting = false, celebrating = false, working = false, frozenAt, showCaption = true, decorations = NO_DECORATIONS }: FarmGardenProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<FarmWorld | null>(null);
  const [images, setImages] = useState<FarmImages | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [clock, setClock] = useState(() => Date.now());
  const reducedMotion = useReducedMotion();
  const frozen = frozenAt !== undefined;
  const still = reducedMotion || frozen;

  if (!worldRef.current) worldRef.current = new FarmWorld({ reducedMotion: still });
  const world = worldRef.current;
  if (import.meta.env.VITE_E2E && !frozenAt) (window as unknown as { __farm?: FarmWorld }).__farm = world;

  useEffect(() => {
    let cancelled = false;
    loadFarmImages()
      .then((imgs) => !cancelled && setImages(imgs))
      .catch(() => !cancelled && setLoadFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  // Ekinler zamanla büyüdüğü için tarlayı dakikada bir yeniden türet.
  useEffect(() => {
    if (frozen) return;
    const timer = window.setInterval(() => setClock(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, [frozen]);

  const now = frozenAt ?? new Date(clock);
  const field = useMemo(
    () => deriveField(completions, weekStart, now),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [completions, weekStart, now.getTime()],
  );

  useEffect(() => world.setReducedMotion(still), [world, still]);
  useEffect(() => world.setEvents(frozen ? {} : { onPlant: sounds.plant, onCelebrationStart: sounds.celebrate }), [world, frozen]);
  useEffect(() => world.setField(field.plants, performance.now()), [world, field]);
  useEffect(() => world.setDecorations(decorations), [world, decorations]);
  useEffect(() => world.setResting(resting && !frozen), [world, resting, frozen]);
  useEffect(() => world.setWorking(working && !frozen), [world, working, frozen]);
  useEffect(() => world.setHour(frozen ? 12 : new Date(clock).getHours()), [world, clock, frozen]);

  const wasCelebrating = useRef(celebrating);
  useEffect(() => {
    if (celebrating && !wasCelebrating.current) world.celebrate();
    wasCelebrating.current = celebrating;
  }, [world, celebrating]);

  // Çizim döngüsü
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!images || !ctx) return;
    let frame = 0;
    let last = performance.now();
    const render = (t: number) => {
      const dt = Math.min(0.1, (t - last) / 1000);
      last = t;
      world.update(dt, t);
      world.draw(ctx, images, t);
    };
    if (still) {
      // Hareketsiz mod: yalnızca ara sıra yeniden çiz (gökkuşağı, düşünce balonu için).
      render(performance.now());
      const timer = window.setInterval(() => render(performance.now()), 500);
      return () => window.clearInterval(timer);
    }
    const loop = (t: number) => {
      render(t);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [images, world, still]);

  const total = field.plants.length + field.overflow;
  const description = describeField(field);
  const caption = working && !frozen
    ? 'Sen odaklanırken çiftçi de tarlada çalışıyor.'
    : resting && !frozen
      ? 'Çiftçi bankta biraz dalgın; dünden kalan görevler var.'
      : description;

  return (
    <figure className="farm">
      <div className="farm-frame">
        <canvas
          ref={canvasRef}
          width={SCENE_W}
          height={SCENE_H}
          role="img"
          aria-label={caption}
          className={images ? '' : 'is-loading'}
        />
        {loadFailed && <p className="farm-error">Bahçe görselleri yüklenemedi.</p>}
        {field.overflow > 0 && <span className="farm-badge">+{field.overflow}</span>}
      </div>
      {showCaption && (
        <figcaption className="farm-caption">
          <span>{caption}</span>
          <span className="farm-count" aria-hidden="true">
            {total > 0 ? `${total} ekin` : 'Yeni hafta'}
          </span>
        </figcaption>
      )}
    </figure>
  );
}
