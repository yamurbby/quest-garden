/**
 * Küçük ses efektleri. Ses dosyası kullanılmaz; hepsi Web Audio API ile anında üretilir
 * (lisans gerektirmez, çevrimdışı çalışır, uygulamayı büyütmez).
 *
 * Tarayıcılar sesi ancak kullanıcı bir yere dokunduktan sonra başlatmaya izin verir;
 * bu yüzden ses bağlamı ilk çalmada oluşturulur ve gerekirse "uyandırılır".
 */

let context: AudioContext | null = null;
let enabled = true;
const MASTER = 0.6;

export function setSoundEnabled(value: boolean): void {
  enabled = value;
}

function audio(): AudioContext | null {
  if (!enabled || typeof window === 'undefined') return null;
  if (!context) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      context = new Ctor();
    } catch {
      return null;
    }
  }
  if (context.state === 'suspended') void context.resume().catch(() => undefined);
  return context;
}

interface ToneOptions {
  type?: OscillatorType;
  gain?: number;
  slideTo?: number;
  attack?: number;
}

/** Yumuşak başlayıp sönen tek bir nota. */
function tone(ctx: AudioContext, freq: number, start: number, duration: number, opts: ToneOptions = {}): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const t0 = ctx.currentTime + start;
  const peak = (opts.gain ?? 0.08) * MASTER;
  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (opts.slideTo) osc.frequency.exponentialRampToValueAtTime(opts.slideTo, t0 + duration);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(peak, t0 + (opts.attack ?? 0.012));
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

/** Yağmur: süzgeçten geçirilmiş, yavaşça açılıp kapanan beyaz gürültü. */
function rain(ctx: AudioContext, duration: number): void {
  const length = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    // Arada tek tük "damla" tıkırtıları
    const drop = Math.random() < 0.0009 ? (Math.random() - 0.5) * 3 : 0;
    data[i] = (Math.random() * 2 - 1) * 0.6 + drop;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1400;
  filter.Q.value = 0.6;
  const gain = ctx.createGain();
  const t0 = ctx.currentTime;
  const peak = 0.05 * MASTER;
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.6);
  gain.gain.setValueAtTime(peak, t0 + duration - 0.8);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(t0);
}

/** Kısa, süzgeçli gürültü patlaması (su sıçraması gibi). */
function burstNoise(ctx: AudioContext, duration: number, freq: number, gain: number): void {
  const length = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.value = gain * MASTER;
  source.connect(filter).connect(g).connect(ctx.destination);
  source.start();
}

/** Kısa kuş cıvıltısı: hızlı yukarı kayan iki üç nota. */
function bird(ctx: AudioContext, start: number): void {
  const base = 2200 + Math.random() * 900;
  const notes = 2 + Math.floor(Math.random() * 2);
  for (let i = 0; i < notes; i++) {
    tone(ctx, base, start + i * 0.11, 0.08, { type: 'sine', gain: 0.035, slideTo: base * 1.35, attack: 0.005 });
  }
}

export const sounds = {
  /** Görev işaretlenince: iki notalı yumuşak "ding". */
  complete(): void {
    const ctx = audio();
    if (!ctx) return;
    tone(ctx, 659.25, 0, 0.18, { type: 'triangle', gain: 0.09 });
    tone(ctx, 987.77, 0.08, 0.28, { type: 'triangle', gain: 0.07 });
  },

  /** Çiftçi ekini toprağa koyunca: tombul bir "pıt". */
  plant(): void {
    const ctx = audio();
    if (!ctx) return;
    tone(ctx, 540, 0, 0.11, { type: 'sine', gain: 0.12, slideTo: 230, attack: 0.004 });
    tone(ctx, 1200, 0.02, 0.05, { type: 'sine', gain: 0.03, slideTo: 900, attack: 0.003 });
  },

  /** Odak süresi dolunca: yumuşak, çan gibi üç nota. */
  focusDone(): void {
    const ctx = audio();
    if (!ctx) return;
    [783.99, 1046.5, 1318.51].forEach((f, i) => {
      tone(ctx, f, i * 0.32, 1.4, { type: 'sine', gain: 0.09, attack: 0.01 });
      tone(ctx, f * 2, i * 0.32, 0.6, { type: 'sine', gain: 0.02, attack: 0.01 });
    });
  },

  /** Mini oyun: civciv zıplayınca minik bir "pıp". */
  hop(): void {
    const ctx = audio();
    if (!ctx) return;
    tone(ctx, 880, 0, 0.07, { type: 'sine', gain: 0.045, slideTo: 1320, attack: 0.003 });
  },

  /** Mini oyun: ineğe çarpınca yumuşak bir "puf". */
  bump(): void {
    const ctx = audio();
    if (!ctx) return;
    tone(ctx, 220, 0, 0.18, { type: 'triangle', gain: 0.08, slideTo: 110, attack: 0.004 });
  },

  /** Mini oyun: suya düşünce kısa bir "şap". */
  splash(): void {
    const ctx = audio();
    if (!ctx) return;
    burstNoise(ctx, 0.35, 1100, 0.07);
    tone(ctx, 500, 0, 0.12, { type: 'sine', gain: 0.03, slideTo: 200 });
  },

  /** Mini oyun: mısır toplayınca iki parlak "tink". */
  corn(): void {
    const ctx = audio();
    if (!ctx) return;
    tone(ctx, 1318.51, 0, 0.09, { type: 'square', gain: 0.025, attack: 0.003 });
    tone(ctx, 1760, 0.07, 0.14, { type: 'square', gain: 0.022, attack: 0.003 });
  },

  /** Üçlü hasat: ürünler toplanınca "pop"; zincir ilerledikçe ses yükselir. */
  match(combo = 1): void {
    const ctx = audio();
    if (!ctx) return;
    const base = 523.25 * Math.pow(2, (Math.min(combo, 6) - 1) * (2 / 12));
    tone(ctx, base, 0, 0.12, { type: 'triangle', gain: 0.07, slideTo: base * 1.5, attack: 0.004 });
    tone(ctx, base * 2, 0.04, 0.1, { type: 'sine', gain: 0.03, attack: 0.004 });
  },

  /** Üçlü hasat: özel ürün (çapa, gökkuşağı tohumu) oluşunca ya da patlayınca. */
  special(): void {
    const ctx = audio();
    if (!ctx) return;
    [880, 1108.73, 1318.51, 1760].forEach((f, i) => tone(ctx, f, i * 0.05, 0.25, { type: 'sine', gain: 0.045 }));
    burstNoise(ctx, 0.25, 3000, 0.03);
  },

  /** Üçlü hasat: eşleşmeyen yer değiştirme. */
  nope(): void {
    const ctx = audio();
    if (!ctx) return;
    tone(ctx, 300, 0, 0.09, { type: 'triangle', gain: 0.05, slideTo: 220, attack: 0.004 });
    tone(ctx, 260, 0.1, 0.1, { type: 'triangle', gain: 0.04, slideTo: 200, attack: 0.004 });
  },

  /** Mini oyun bitti: aşağı inen üç yumuşak nota. */
  gameOver(): void {
    const ctx = audio();
    if (!ctx) return;
    [523.25, 440, 349.23].forEach((f, i) => tone(ctx, f, i * 0.18, 0.3, { type: 'triangle', gain: 0.06 }));
  },

  /** Bahçeye yeni süs: parıltılı yükselen arpej. */
  unlock(): void {
    const ctx = audio();
    if (!ctx) return;
    [783.99, 987.77, 1174.66, 1567.98, 1975.53].forEach((f, i) => tone(ctx, f, i * 0.07, 0.4, { type: 'sine', gain: 0.05 }));
  },

  /** Mini oyun: civciv anne tavuğa kavuşunca neşeli bir melodi. */
  crossed(): void {
    const ctx = audio();
    if (!ctx) return;
    [659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => tone(ctx, f, i * 0.09, 0.22, { type: 'triangle', gain: 0.06 }));
    bird(ctx, 0.45);
  },

  /** Günün tüm görevleri bitince: yağmur, ardından kuş cıvıltıları ve küçük bir melodi. */
  celebrate(): void {
    const ctx = audio();
    if (!ctx) return;
    rain(ctx, 3.3);
    const melody = [523.25, 659.25, 783.99, 1046.5];
    melody.forEach((f, i) => tone(ctx, f, 3.3 + i * 0.13, 0.35, { type: 'triangle', gain: 0.06 }));
    for (let i = 0; i < 6; i++) bird(ctx, 3.9 + i * 0.75 + Math.random() * 0.4);
  },
};
