/**
 * "Civcivi karşıya geçir" oyununun kuralları (saf fonksiyonlar, testli).
 *
 * Alan 10 sütun × 12 satırlık bir ızgaradır (1 kare = 16 piksel). Yukarıdan aşağıya:
 *   0      → karşı kıyı: anne tavuk burada bekler (hedef)
 *   1      → kıyı (güvenli)
 *   2–5    → nehir: kayan kütükler (ileride dalıp çıkan kaplumbağalar); civciv üstlerinde değilse suya düşer
 *   6      → çayır (güvenli)
 *   7–10   → çiftlik yolu: yürüyen inekler (ileride saman arabaları); çarparsa bir can gider
 *   11     → başlangıç (güvenli)
 *
 * Puanlı oyun: 3 can; her yeni satır +10, her geçiş +100, her mısır +25.
 * Her geçişte oyun biraz zorlaşır (bkz. buildLanes).
 *
 * Hiçbir nesnenin konumu saklanmaz: her şey "geçen süreden" hesaplanır, bu yüzden kurallar
 * kolayca test edilebilir.
 */
export const TILE = 16;
export const COLS = 10;
export const ROWS = 12;
export const FIELD_W = COLS * TILE;
export const FIELD_H = ROWS * TILE;
export const START = { col: 4, row: 11 };
export const GOAL_ROW = 0;

export type LaneKind = 'cow' | 'log' | 'turtle';

export interface LaneItem {
  /** Nesnenin genişliği (piksel) */
  width: number;
  /** Başlangıç ofseti (piksel) */
  offset: number;
  /** Yol şeridinde inek yerine saman arabası */
  wagon?: boolean;
}

export interface Lane {
  row: number;
  kind: LaneKind;
  /** +1 sağa, -1 sola */
  dir: 1 | -1;
  /** piksel / saniye (zorluk çarpanı uygulanmış) */
  speed: number;
  items: LaneItem[];
}

/** Bir şeridin tekrar periyodu: nesne ekranın bir ucundan çıkıp öbüründen girer. */
export const LANE_PERIOD = FIELD_W + 64;

/** İlk seviyedeki şeritler (en kolay hâli). */
export const BASE_LANES: Lane[] = [
  { row: 2, kind: 'log', dir: 1, speed: 18, items: [{ width: 48, offset: 0 }, { width: 48, offset: 112 }] },
  { row: 3, kind: 'log', dir: -1, speed: 26, items: [{ width: 64, offset: 30 }, { width: 48, offset: 150 }] },
  { row: 4, kind: 'log', dir: 1, speed: 22, items: [{ width: 48, offset: 10 }, { width: 48, offset: 90 }, { width: 32, offset: 170 }] },
  { row: 5, kind: 'log', dir: -1, speed: 16, items: [{ width: 64, offset: 0 }, { width: 48, offset: 120 }] },
  { row: 7, kind: 'cow', dir: -1, speed: 20, items: [{ width: 22, offset: 0 }, { width: 22, offset: 112 }] },
  { row: 8, kind: 'cow', dir: 1, speed: 28, items: [{ width: 22, offset: 40 }, { width: 22, offset: 150 }] },
  { row: 9, kind: 'cow', dir: -1, speed: 16, items: [{ width: 22, offset: 20 }, { width: 22, offset: 90 }, { width: 22, offset: 170 }] },
  { row: 10, kind: 'cow', dir: 1, speed: 24, items: [{ width: 22, offset: 60 }] },
];

/** Bir saman arabasının genişliği (iki inek boyu kadar). */
export const WAGON_W = 40;
/** Kaplumbağa sürüsündeki her kaplumbağa bir kare genişliğindedir. */
export const TURTLE_W = TILE;

export interface Difficulty {
  /** Kaçıncı tur (0 = ilk) */
  level: number;
  /** Tüm şeritlerin hız çarpanı */
  speed: number;
  /** Kütüklerin kısalma miktarı (piksel) */
  logShrink: number;
  turtles: boolean;
  wagons: number;
  extraCow: boolean;
}

/**
 * Zorluk her başarılı geçişte artar:
 *   1. geçişten sonra  → kütükler kısalır, her şey biraz hızlanır
 *   2. geçişten sonra  → 3. satırdaki kütüklerin yerini dalıp çıkan kaplumbağalar alır
 *   3. geçişten sonra  → yola bir saman arabası çıkar
 *   4. geçişten sonra  → ilk yol şeridine bir inek daha katılır, kütükler daha da kısalır
 *   5. geçişten sonra  → ikinci saman arabası
 * Hız 2 katında sabitlenir; oyun her zaman kazanılabilir kalır (testlerde bir "bot" oynar).
 */
export function difficultyFor(crossings: number): Difficulty {
  const level = Math.max(0, Math.floor(crossings));
  return {
    level,
    speed: Math.min(2, 1 + level * 0.12),
    logShrink: level >= 4 ? 16 : level >= 1 ? 8 : 0,
    turtles: level >= 2,
    wagons: level >= 5 ? 2 : level >= 3 ? 1 : 0,
    extraCow: level >= 4,
  };
}

export function buildLanes(crossings: number): Lane[] {
  const d = difficultyFor(crossings);
  return BASE_LANES.map((base) => {
    const lane: Lane = { ...base, speed: base.speed * d.speed, items: base.items.map((i) => ({ ...i })) };
    if (lane.kind === 'log') {
      lane.items = lane.items.map((i) => ({ ...i, width: Math.max(32, i.width - d.logShrink) }));
      if (lane.row === 3 && d.turtles) {
        lane.kind = 'turtle';
        lane.items = [
          { width: TURTLE_W * 3, offset: 20 },
          { width: TURTLE_W * 2, offset: 104 },
          { width: TURTLE_W * 3, offset: 168 },
        ];
      }
    }
    if (lane.kind === 'cow') {
      if (lane.row === 8 && d.wagons >= 1) lane.items[1] = { width: WAGON_W, offset: lane.items[1].offset, wagon: true };
      if (lane.row === 10 && d.wagons >= 2) lane.items[0] = { width: WAGON_W, offset: lane.items[0].offset, wagon: true };
      if (lane.row === 7 && d.extraCow) lane.items.push({ width: 22, offset: 56 });
    }
    return lane;
  });
}

export function laneAt(lanes: Lane[], row: number): Lane | undefined {
  return lanes.find((l) => l.row === row);
}

function mod(a: number, n: number) {
  return ((a % n) + n) % n;
}

/**
 * Bir şeritteki nesnelerin t anındaki sol kenar x konumları.
 * Nesneler -64 ile FIELD_W arasında dolaşır; ekran kenarında kaybolup öbür taraftan girer.
 */
export function itemsAt(lane: Lane, t: number): { x: number; width: number; index: number; wagon: boolean }[] {
  const travelled = lane.dir * lane.speed * t;
  return lane.items.map((item, index) => ({
    x: mod(item.offset + travelled, LANE_PERIOD) - 64,
    width: item.width,
    index,
    wagon: item.wagon === true,
  }));
}

// ---- Kaplumbağalar ----

/** Bir dalış döngüsü (saniye): yüzeyde → dalmaya başlar (uyarı) → su altında → çıkar. */
export const TURTLE_CYCLE = 6;
const TURTLE_WARN_AT = 3.6;
const TURTLE_UNDER_AT = 4.4;
const TURTLE_UP_AT = 5.5;

export type TurtleState = 'up' | 'diving' | 'under';

/** Her sürü farklı zamanda dalar; böylece şerit hiçbir an tamamen kapanmaz. */
export function turtleState(itemIndex: number, t: number): TurtleState {
  const phase = mod(t + itemIndex * 2.1, TURTLE_CYCLE);
  if (phase < TURTLE_WARN_AT || phase >= TURTLE_UP_AT) return 'up';
  return phase < TURTLE_UNDER_AT ? 'diving' : 'under';
}

// ---- Çarpışmalar ----

/** Civcivin çarpışma kutusu: karenin ortasındaki 10 piksel. */
export function chickSpan(chickX: number): [number, number] {
  return [chickX + 3, chickX + 13];
}

export function hitByCow(lane: Lane, t: number, chickX: number): boolean {
  if (lane.kind !== 'cow') return false;
  const [a, b] = chickSpan(chickX);
  return itemsAt(lane, t).some(({ x, width }) => b > x + 2 && a < x + width - 2);
}

/** Civcivin ortası bir kütüğün ya da yüzeydeki bir kaplumbağanın üstünde mi? */
export function onFloat(lane: Lane, t: number, chickX: number): boolean {
  if (lane.kind === 'cow') return true;
  const center = chickX + TILE / 2;
  return itemsAt(lane, t).some(
    ({ x, width, index }) =>
      center >= x + 2 && center <= x + width - 2 && (lane.kind === 'log' || turtleState(index, t) !== 'under'),
  );
}

export type Outcome = 'ok' | 'bumped' | 'splash' | 'crossed';

/**
 * Civcivin bulunduğu yere göre durumu: hedefe ulaştı mı, ineğe çarptı mı, suya düştü mü?
 * Kütük civcivi kenardan dışarı taşırsa da suya düşer.
 */
export function evaluate(lanes: Lane[], row: number, chickX: number, t: number): Outcome {
  if (row === GOAL_ROW) return 'crossed';
  const lane = laneAt(lanes, row);
  if (!lane) return 'ok';
  if (lane.kind === 'cow') return hitByCow(lane, t, chickX) ? 'bumped' : 'ok';
  if (chickX < -6 || chickX > FIELD_W - 10) return 'splash';
  return onFloat(lane, t, chickX) ? 'ok' : 'splash';
}

/** Kütük ya da kaplumbağa üstündeyken civciv onlarla birlikte kayar (piksel/saniye). */
export function driftSpeed(lanes: Lane[], row: number): number {
  const lane = laneAt(lanes, row);
  return lane && lane.kind !== 'cow' ? lane.dir * lane.speed : 0;
}

export type Move = 'up' | 'down' | 'left' | 'right';

/** Bir adım zıpla; alanın dışına çıkılamaz. x sütun ızgarasına yeniden hizalanmaz (kütükte kayabilir). */
export function step(pos: { x: number; row: number }, move: Move): { x: number; row: number } {
  switch (move) {
    case 'up': return { x: pos.x, row: Math.max(0, pos.row - 1) };
    case 'down': return { x: pos.x, row: Math.min(ROWS - 1, pos.row + 1) };
    case 'left': return { x: Math.max(0, pos.x - TILE), row: pos.row };
    case 'right': return { x: Math.min(FIELD_W - TILE, pos.x + TILE), row: pos.row };
  }
}

// ---- Puan ve canlar ----

export const START_LIVES = 3;
export const POINTS = { row: 10, crossing: 100, corn: 25 } as const;

export interface RunState {
  score: number;
  lives: number;
  crossings: number;
  /** Bu denemede ulaşılan en ileri satır (yeni satırlar puan kazandırır) */
  furthestRow: number;
  corn: number;
}

export function newRun(): RunState {
  return { score: 0, lives: START_LIVES, crossings: 0, furthestRow: START.row, corn: 0 };
}

/** İlk kez ulaşılan her satır +10 puan. Geri gidip yeniden ilerlemek puan getirmez. */
export function reachRow(run: RunState, row: number): RunState {
  if (row >= run.furthestRow || row === GOAL_ROW) return run;
  return { ...run, furthestRow: row, score: run.score + POINTS.row * (run.furthestRow - row) };
}

/** Anne tavuğa ulaşınca: +100 ve yeni deneme baştan (oyun bir kademe zorlaşır). */
export function crossed(run: RunState): RunState {
  return { ...run, score: run.score + POINTS.crossing + POINTS.row, crossings: run.crossings + 1, furthestRow: START.row };
}

export function collectCorn(run: RunState): RunState {
  return { ...run, score: run.score + POINTS.corn, corn: run.corn + 1 };
}

export function loseLife(run: RunState): RunState {
  return { ...run, lives: Math.max(0, run.lives - 1), furthestRow: START.row };
}

export function isGameOver(run: RunState): boolean {
  return run.lives <= 0;
}

/** Mısır, civcivin çarpışma kutusuyla örtüşürse toplanır. */
export function touchesCorn(chickX: number, cornX: number): boolean {
  const [a, b] = chickSpan(chickX);
  return b > cornX + 1 && a < cornX + 7;
}
