/**
 * Piksel çiftlik sahnesi: yerleşim, çiftçinin davranışı ve çizim.
 *
 * Sahne 288×176 "piksel" büyüklüğündedir; ekranda tam sayı katlarıyla büyütülür.
 * Bu dosya React'ten bağımsızdır: FarmGarden bileşeni her karede `update` ve `draw` çağırır.
 *
 * Çiftçinin öncelik sırası:
 *   1. Kutlama (yağmur → gökkuşağı → sevinç dansı)
 *   2. Ekim kuyruğu: yeni tamamlanan her görev için tarlaya yürüyüp eker
 *   3. Dünden kalan görev varsa bankta dalgın oturur
 *   4. Yoksa bahçede dolaşır, arada durup dinlenir
 */
import {
  CHICK_FRAME,
  CROP_CELL_H,
  CROP_CELL_W,
  CROP_ROW,
  FARMER_FEET_Y,
  FARMER_FRAME,
  FARMER_IDLE_FRAMES,
  FARMER_WALK_FRAMES,
  FENCE,
  HOUSE_RECT,
  TREE_RECT,
  type FarmImages,
} from './farmAssets';
import { FIELD_COLUMNS, FIELD_ROWS, type FieldPlant } from './fieldRules';
import { DECOR_SPOTS, drawDecoration, drawDecorationLight } from './decorArt';
import type { DecorationId } from './decorations';
import { drawSprite, type Sprite } from '../../shared/pixelSprite';
import {
  PALETTE,
  drawBarrel,
  drawCrate,
  drawFlowerPatch,
  drawGrass,
  drawRiverBase,
  drawRiverFlow,
  drawRock,
  drawSandRect,
  makeBush,
  makeFlowerCluster,
} from './sceneArt';

export const SCENE_W = 288;
export const SCENE_H = 176;

type Point = { x: number; y: number };
type Facing = 'down' | 'up' | 'left' | 'right';

// ---- Yerleşim ----
const FIELD_OUTER = { x: 104, y: 80, w: 144, h: 80 };
const FIELD_INNER = { x: 120, y: 96 };
/** Çiftçi tarlanın içinde bu çizgi boyunca yukarı/aşağı yürür (ilk sütunun kenarı). */
const LANE_X = 124;
const PLOTS_X = FIELD_INNER.x;
const GATE_ROW_Y = 112; // sol çitteki geçit (bu karede çit çizilmez)
const HOUSE_POS = { x: 4, y: 6 };
const BENCH = { x: 190, y: 50, w: 24 };
const SIT_POINT: Point = { x: BENCH.x + 12, y: 64 };
const RIVER = { x: 262, w: 26 };
const SOIL = PALETTE.soil;
const SOIL_DARK = PALETTE.soilDark;
const SOIL_LIGHT = PALETTE.soilLight;
const WOOD_OUT = 'rgb(74,33,35)';
const WOOD = 'rgb(138,54,37)';
const WOOD_LIGHT = 'rgb(174,73,36)';

/**
 * Ağaçlar (paketteki akçaağaç): [kare (2 = orta, 3 = büyük), x, taban y, aynala]
 * Üst sıra bahçeyi çevreleyen ormanın kenarıdır; köşedekiler sahneyi çerçeveler.
 */
const TREES: [2 | 3, number, number, boolean][] = [
  [3, 78, 30, false], [2, 104, 26, true], [3, 118, 34, true], [3, 146, 28, false],
  [2, 172, 24, false], [3, 186, 32, true], [3, 228, 26, false],
  [3, 220, 78, false], // bankın yanındaki ağaç
  [3, -10, 180, true], [2, 236, 182, false],
];
const BUSHES: [number, number, boolean][] = [
  [120, 50, true], [96, 163, true], [140, 164, false], [176, 165, true], [242, 96, false],
];
/** Boş çimenlerdeki çiçek kümeleri: [x, y] (sol üst köşe) */
const FLOWER_CLUSTERS: [number, number][] = [
  [92, 40], [136, 44], [160, 56], [96, 66], [226, 88], [8, 112], [26, 150], [70, 136],
  [84, 152], [118, 166], [158, 166], [196, 166], [214, 150], [62, 106], [246, 132], [250, 68],
];
const FLOWER_PATCHES: [number, number][] = [
  [70, 106], [12, 128], [150, 64], [240, 64], [176, 58], [86, 148], [250, 134], [34, 108],
];
const CRATES: [number, number, string][] = [
  [6, 100, '#e84f4f'], [20, 101, '#f2a43a'],
];
const ROCKS: [number, number, 'small' | 'big'][] = [
  [248, 56, 'big'], [254, 104, 'small'], [64, 138, 'small'], [100, 136, 'small'],
];
/** Çiftçinin ve civcivlerin gezebileceği açık alanlar ve kaçındıkları engeller (x1, y1, x2, y2) */
const WALK_ZONES: [number, number, number, number][] = [
  [8, 108, 44, 168], [46, 132, 100, 170], [88, 40, 186, 74], [100, 164, 240, 172], [250, 70, 258, 160],
];
const WALK_OBSTACLES: [number, number, number, number][] = [
  [FIELD_OUTER.x - 2, FIELD_OUTER.y - 4, FIELD_OUTER.x + FIELD_OUTER.w + 2, FIELD_OUTER.y + FIELD_OUTER.h + 2],
  [0, 0, 84, 104], // ev
  [BENCH.x - 2, BENCH.y, BENCH.x + BENCH.w + 2, BENCH.y + 18],
  [224, 64, 250, 82], // bankın yanındaki ağacın gövdesi
  [RIVER.x - 4, 0, SCENE_W, SCENE_H],
];
type Rect = [number, number, number, number];
/** Açılan bahçe süslerinin kapladığı alanlar (setDecorations günceller). */
let decorObstacles: Rect[] = [];
function insideRect(x: number, y: number, [x1, y1, x2, y2]: Rect) {
  return x >= x1 && x <= x2 && y >= y1 && y <= y2;
}
function rectsOverlap(a: Rect, b: Rect) {
  return a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
}
function obstacles(): Rect[] {
  return decorObstacles.length ? [...WALK_OBSTACLES, ...decorObstacles] : WALK_OBSTACLES;
}
/**
 * İki nokta arası düz yol engellere çarpmıyor mu?
 * Başlangıç noktası zaten bir engelin içindeyse (ör. süs tam civcivin olduğu yere açıldıysa)
 * o engel yok sayılır; böylece kimse sıkışıp kalmaz.
 */
function walkPathClear(from: Point, to: Point): boolean {
  const list = obstacles().filter((r) => !insideRect(from.x, from.y, r));
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 3);
  for (let i = 1; i <= steps; i++) {
    const x = from.x + ((to.x - from.x) * i) / steps;
    const y = from.y + ((to.y - from.y) * i) / steps;
    if (list.some((r) => insideRect(x, y, r))) return false;
  }
  return true;
}

/** Çiftçinin dolaşabildiği noktalar ve aralarındaki yollar (çitin ve evin içinden geçmez). */
const NODES: Record<string, Point> = {
  door: { x: 52, y: 106 },
  path: { x: 52, y: 122 },
  gateOut: { x: 94, y: 122 },
  gateIn: { x: LANE_X, y: 122 },
  topLeft: { x: 94, y: 74 },
  topMid: { x: 160, y: 74 },
  bench: SIT_POINT,
  tree: { x: 238, y: 82 },
  right: { x: 252, y: 118 },
  bottomRight: { x: 236, y: 166 },
  bottomMid: { x: 160, y: 166 },
  bottomLeft: { x: 52, y: 154 },
  yard: { x: 26, y: 132 },
};
const EDGES: [string, string][] = [
  ['door', 'path'], ['path', 'gateOut'], ['gateOut', 'gateIn'], ['gateOut', 'topLeft'], ['path', 'yard'],
  ['path', 'bottomLeft'], ['yard', 'bottomLeft'], ['topLeft', 'topMid'], ['topMid', 'bench'],
  ['bench', 'tree'], ['topMid', 'tree'], ['tree', 'right'], ['right', 'bottomRight'],
  ['bottomRight', 'bottomMid'], ['bottomMid', 'bottomLeft'],
];

function plotRect(plotIndex: number) {
  const col = plotIndex % FIELD_COLUMNS;
  const row = Math.floor(plotIndex / FIELD_COLUMNS);
  return { x: PLOTS_X + col * 16, y: FIELD_INNER.y + row * 16 };
}

/**
 * Çiftçi parselin yanında, satırın içinde durur (çitin üstüne çıkmaz).
 * İlk sütunda parselin sağına, diğerlerinde soluna geçer.
 */
function standPointFor(plotIndex: number): Point {
  const r = plotRect(plotIndex);
  const firstColumn = plotIndex % FIELD_COLUMNS === 0;
  return { x: firstColumn ? r.x + 19 : r.x - 3, y: r.y + 11 };
}

function plantFacing(plotIndex: number): Facing {
  return plotIndex % FIELD_COLUMNS === 0 ? 'left' : 'right';
}

function isInField(p: Point): boolean {
  return p.x > FIELD_OUTER.x + 8 && p.x < FIELD_OUTER.x + FIELD_OUTER.w && p.y > FIELD_OUTER.y && p.y < FIELD_OUTER.y + FIELD_OUTER.h;
}

function nearestNode(p: Point): string {
  let best = 'door';
  let bestD = Infinity;
  for (const [name, n] of Object.entries(NODES)) {
    if (name === 'gateIn') continue;
    const d = Math.hypot(n.x - p.x, n.y - p.y);
    if (d < bestD) [best, bestD] = [name, d];
  }
  return best;
}

/** Düğümler arası en kısa yol (Dijkstra; düğüm sayısı çok az). */
function graphPath(from: string, to: string): string[] {
  const dist: Record<string, number> = {};
  const prev: Record<string, string | undefined> = {};
  const open = new Set(Object.keys(NODES));
  for (const k of open) dist[k] = Infinity;
  dist[from] = 0;
  while (open.size) {
    let u = '';
    for (const k of open) if (u === '' || dist[k] < dist[u]) u = k;
    open.delete(u);
    if (u === to) break;
    for (const [a, b] of EDGES) {
      const v = a === u ? b : b === u ? a : null;
      if (!v || !open.has(v)) continue;
      const alt = dist[u] + Math.hypot(NODES[u].x - NODES[v].x, NODES[u].y - NODES[v].y);
      if (alt < dist[v]) [dist[v], prev[v]] = [alt, u];
    }
  }
  const path: string[] = [];
  for (let at: string | undefined = to; at; at = prev[at]) path.unshift(at);
  return path[0] === from ? path : [from, to];
}

// ---- Varlıklar ----
interface Farmer {
  x: number;
  y: number;
  facing: Facing;
  mode: 'idle' | 'walk' | 'plant' | 'sit' | 'dance' | 'work';
  modeStarted: number;
  path: Point[];
  intent: 'wander' | 'plant' | 'sit' | 'work' | null;
  idleUntil: number;
  /** Dinlenmek için bankta oturduğunda kalkacağı an (geciken görev yokken) */
  sitUntil: number;
  plantingTaskId: string | null;
}

interface Chick {
  x: number;
  y: number;
  target: Point | null;
  facingRight: boolean;
  waitUntil: number;
  phase: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  age: number;
  color: string;
  size: number;
}

interface DisplayedPlant extends FieldPlant {
  shownAt: number;
}

export interface FarmWorldOptions {
  reducedMotion: boolean;
}

/** Sahnede olan anlar (ör. ses çalmak için). */
export interface FarmWorldEvents {
  onPlant?: () => void;
  onCelebrationStart?: () => void;
}

export class FarmWorld {
  private plants = new Map<string, DisplayedPlant>();
  private latestField = new Map<string, FieldPlant>();
  private plantQueue: string[] = [];
  private initialized = false;
  private resting = false;
  private celebrationPending = false;
  private celebrationStart = -1;
  private particles: Particle[] = [];
  private farmer: Farmer;
  private chicks: Chick[];
  private background: HTMLCanvasElement | null = null;
  private rainDrops: Point[];
  private reducedMotion: boolean;
  private hour = 12;
  private events: FarmWorldEvents = {};
  /** Odak zamanlayıcısı çalışırken çiftçi tarlada çapalar/sular. */
  private working = false;
  private decorations: DecorationId[] = [];
  private decorationsShown = false;
  private workPlot = 0;
  /** Bir parselde kaç ms sulama yapacağı (her parselde değişir) */
  private workStint = 4000;

  constructor(options: FarmWorldOptions) {
    this.reducedMotion = options.reducedMotion;
    const door = NODES.door;
    this.farmer = { x: door.x, y: door.y, facing: 'down', mode: 'idle', modeStarted: 0, path: [], intent: null, idleUntil: 1500, sitUntil: 0, plantingTaskId: null };
    this.chicks = [
      { x: 16, y: 128, target: null, facingRight: true, waitUntil: 0, phase: 0 },
      { x: 70, y: 150, target: null, facingRight: false, waitUntil: 700, phase: 0.4 },
      { x: 140, y: 64, target: null, facingRight: true, waitUntil: 1400, phase: 0.8 },
    ];
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    this.rainDrops = Array.from({ length: 70 }, () => ({ x: rand() * SCENE_W, y: rand() * SCENE_H }));
  }

  setReducedMotion(value: boolean) {
    this.reducedMotion = value;
    if (value) {
      // Bekleyen ekimleri hemen göster, çiftçiyi sabit konuma al.
      for (const id of this.plantQueue) this.revealPlant(id, -10_000);
      if (this.farmer.plantingTaskId) this.revealPlant(this.farmer.plantingTaskId, -10_000);
      this.farmer.plantingTaskId = null;
      this.plantQueue = [];
      this.particles = [];
    }
  }

  setEvents(events: FarmWorldEvents) {
    this.events = events;
  }

  setHour(hour: number) {
    this.hour = hour;
  }

  setWorking(value: boolean) {
    if (value && !this.working) this.workPlot = Math.floor(Math.random() * FIELD_COLUMNS * FIELD_ROWS);
    this.working = value;
  }

  /** Mini oyun puanlarıyla açılan süsler. Sonradan açılan süs parıltıyla belirir. */
  setDecorations(ids: DecorationId[]) {
    const same = ids.length === this.decorations.length && ids.every((id, i) => id === this.decorations[i]);
    if (same) return;
    const added = ids.filter((id) => !this.decorations.includes(id));
    this.decorations = [...ids];
    decorObstacles = ids.map((id) => DECOR_SPOTS[id].footprint);
    this.background = null; // altında kalan çiçekleri kaldırmak için zemini yeniden çiz
    if (this.decorationsShown && !this.reducedMotion) {
      for (const id of added) {
        const [x1, y1, x2, y2] = DECOR_SPOTS[id].footprint;
        for (let i = 0; i < 26; i++) this.spawnSparkle(x1 + Math.random() * (x2 - x1), y1 + Math.random() * (y2 - y1));
      }
    }
    this.decorationsShown = true;
  }

  setResting(value: boolean) {
    this.resting = value;
  }

  /** Türetilmiş tarla durumunu sahneye verir. Yeni ekinler çiftçi tarafından ekilir. */
  setField(plants: FieldPlant[], now: number) {
    this.latestField = new Map(plants.map((p) => [p.taskId, p]));
    // Kaldırılanlar (geri alınan tamamlamalar, yeni hafta)
    for (const id of [...this.plants.keys()]) if (!this.latestField.has(id)) this.plants.delete(id);
    this.plantQueue = this.plantQueue.filter((id) => this.latestField.has(id));
    // Güncel aşama ve parsel bilgisi
    for (const [id, p] of this.plants) this.plants.set(id, { ...p, ...this.latestField.get(id)! });
    // Yeniler
    for (const p of plants) {
      if (this.plants.has(p.taskId) || this.plantQueue.includes(p.taskId)) continue;
      if (!this.initialized || this.reducedMotion) this.revealPlant(p.taskId, this.initialized ? now : -10_000);
      else this.plantQueue.push(p.taskId);
    }
    this.initialized = true;
  }

  celebrate() {
    this.celebrationPending = true;
  }

  get isCelebrating(): boolean {
    return this.celebrationStart >= 0 || this.celebrationPending;
  }

  private revealPlant(taskId: string, now: number) {
    const p = this.latestField.get(taskId);
    if (p) this.plants.set(taskId, { ...p, shownAt: now });
  }

  // ---------------------------------------------------------------- güncelleme

  update(dt: number, now: number) {
    this.updateCelebration(now);
    if (this.reducedMotion) {
      const f = this.farmer;
      const spot = this.resting ? SIT_POINT : NODES.door;
      Object.assign(f, { x: spot.x, y: spot.y, mode: this.resting ? 'sit' : 'idle', facing: 'down', path: [] });
      return;
    }
    this.updateFarmer(dt, now);
    this.updateChicks(dt, now);
    this.particles = this.particles.filter((p) => {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 60 * dt;
      return p.age < p.life;
    });
    for (const d of this.rainDrops) {
      d.y += 150 * dt;
      d.x -= 25 * dt;
      if (d.y > SCENE_H) d.y -= SCENE_H;
      if (d.x < 0) d.x += SCENE_W;
    }
  }

  private celebrationPhase(now: number): 'none' | 'rain' | 'rainbow' {
    if (this.celebrationStart < 0) return 'none';
    const t = now - this.celebrationStart;
    if (this.reducedMotion) return t < 5000 ? 'rainbow' : 'none';
    if (t < 3200) return 'rain';
    if (t < 9500) return 'rainbow';
    return 'none';
  }

  private updateCelebration(now: number) {
    if (this.celebrationPending && this.plantQueue.length === 0 && this.farmer.plantingTaskId === null) {
      this.celebrationPending = false;
      this.celebrationStart = now;
      this.events.onCelebrationStart?.();
    }
    if (this.celebrationStart >= 0 && this.celebrationPhase(now) === 'none') this.celebrationStart = -1;
  }

  private setMode(mode: Farmer['mode'], now: number) {
    this.farmer.mode = mode;
    this.farmer.modeStarted = now;
  }

  /**
   * Hedefe yürüme rotası. Tarlaya yalnızca kapıdan girilir; tarlanın içinde önce patikaya,
   * sonra satıra, sonra parselin yanına gidilir. Dışarıda yol açıksa düz yürünür, değilse
   * çitin ve evin etrafından dolaşan yol ağı kullanılır.
   */
  private routeTo(target: Point, targetNode: string | null, intent: Farmer['intent'], now: number) {
    const f = this.farmer;
    const points: Point[] = [];
    const targetInField = isInField(target);
    const insideTo = (t: Point) => points.push({ x: LANE_X, y: points.length ? points[points.length - 1].y : f.y }, { x: LANE_X, y: t.y }, t);

    if (isInField(f)) {
      if (targetInField) {
        insideTo(target);
      } else {
        points.push({ x: LANE_X, y: f.y }, NODES.gateIn, NODES.gateOut);
        this.appendOutsideRoute(points, NODES.gateOut, 'gateOut', target, targetNode);
      }
    } else if (targetInField) {
      this.appendOutsideRoute(points, f, null, NODES.gateOut, 'gateOut');
      points.push(NODES.gateIn);
      points.push({ x: LANE_X, y: target.y }, target);
    } else {
      this.appendOutsideRoute(points, f, null, target, targetNode);
    }
    f.path = points;
    f.intent = intent;
    this.setMode('walk', now);
  }

  /** Dışarıda bir noktadan diğerine: yol açıksa düz, değilse en yakın düğümler üzerinden. */
  private appendOutsideRoute(points: Point[], from: Point, fromNode: string | null, to: Point, toNode: string | null) {
    if (walkPathClear(from, to)) {
      points.push(to);
      return;
    }
    const start = fromNode ?? nearestNode(from);
    const end = toNode ?? nearestNode(to);
    if (!fromNode) points.push(NODES[start]);
    for (const name of graphPath(start, end).slice(1)) points.push(NODES[name]);
    if (!toNode) points.push(to);
  }

  private updateFarmer(dt: number, now: number) {
    const f = this.farmer;
    const phase = this.celebrationPhase(now);

    if (phase === 'rainbow' && f.plantingTaskId === null) {
      if (f.mode !== 'dance') {
        f.path = [];
        this.setMode('dance', now);
      }
      if (Math.random() < dt * 6) this.spawnSparkle(f.x, f.y - 22);
      return;
    }
    if (f.mode === 'dance' && phase !== 'rainbow') {
      this.setMode('idle', now);
      f.idleUntil = now + 800;
    }

    if (f.mode === 'walk') {
      // Gezinti sırasında yeni bir iş çıkarsa (ekim, kutlama, dinlenme) gezintiyi bırak.
      if (f.intent === 'wander' && (this.plantQueue.length > 0 || this.celebrationPending || this.resting || this.working)) {
        f.path = [];
        f.intent = null;
        this.setMode('idle', now);
        f.idleUntil = now;
        return;
      }
      const target = f.path[0];
      if (!target) {
        this.arrive(now);
        return;
      }
      const dx = target.x - f.x;
      const dy = target.y - f.y;
      const dist = Math.hypot(dx, dy);
      const step = (f.intent === 'plant' ? 44 : 30) * dt;
      if (Math.abs(dx) > Math.abs(dy)) f.facing = dx > 0 ? 'right' : 'left';
      else if (dist > 0.01) f.facing = dy > 0 ? 'down' : 'up';
      if (dist <= step) {
        f.x = target.x;
        f.y = target.y;
        f.path.shift();
      } else {
        f.x += (dx / dist) * step;
        f.y += (dy / dist) * step;
      }
      return;
    }

    if (f.mode === 'plant') {
      if (Math.random() < dt * 14) this.spawnDirt(f.x, f.y + 6);
      if (now - f.modeStarted > 1300) {
        if (f.plantingTaskId) {
          this.revealPlant(f.plantingTaskId, now);
          this.events.onPlant?.();
          const p = this.plants.get(f.plantingTaskId);
          if (p) {
            const r = plotRect(p.plotIndex);
            for (let i = 0; i < 8; i++) this.spawnSparkle(r.x + 8, r.y + 8);
          }
        }
        f.plantingTaskId = null;
        this.setMode('idle', now);
        f.idleUntil = now + 400;
      }
      return;
    }

    if (f.mode === 'work') {
      if (!this.working || this.plantQueue.length > 0 || this.celebrationPending) {
        this.setMode('idle', now);
        f.idleUntil = now + 500;
        return;
      }
      // Sulama kovasından parsele su damlaları
      const spout = this.canSpout();
      if (spout && Math.random() < dt * 32) this.spawnWater(spout.x, spout.y);
      // Bir süre sonra başka bir parsele geçer
      if (now - f.modeStarted > this.workStint) {
        this.workPlot = this.nextWorkPlot();
        this.routeTo(standPointFor(this.workPlot), null, 'work', now);
      }
      return;
    }

    // Yeni bir işe karar ver
    if (this.plantQueue.length > 0) {
      const id = this.plantQueue[0];
      const plant = this.latestField.get(id);
      if (!plant) {
        this.plantQueue.shift();
        return;
      }
      f.plantingTaskId = id;
      this.plantQueue.shift();
      this.routeTo(standPointFor(plant.plotIndex), null, 'plant', now);
      return;
    }
    if (this.working) {
      if (f.mode === 'sit') f.y += 2;
      this.routeTo(standPointFor(this.workPlot), null, 'work', now);
      return;
    }
    if (this.resting) {
      if (f.mode === 'sit') return;
      this.routeTo(SIT_POINT, 'bench', 'sit', now);
      return;
    }
    if (f.mode === 'sit') {
      if (now < f.sitUntil) return; // biraz dinleniyor
      this.setMode('idle', now);
      f.y += 2;
      f.idleUntil = now + 600;
      return;
    }
    if (f.mode === 'idle' && now < f.idleUntil) {
      // Beklerken ara sıra etrafına bakınır.
      if (now - f.modeStarted > 1200 && Math.random() < dt * 0.6) {
        f.facing = (['down', 'left', 'right', 'down'] as Facing[])[Math.floor(Math.random() * 4)];
        f.modeStarted = now;
      }
      return;
    }
    if (now >= f.idleUntil) {
      if (Math.random() < 0.12 && Math.hypot(SIT_POINT.x - f.x, SIT_POINT.y - f.y) > 30) {
        f.sitUntil = 0;
        this.routeTo(SIT_POINT, 'bench', 'sit', now);
        return;
      }
      const target = this.randomWalkPoint(f);
      if (target) this.routeTo(target, null, 'wander', now);
      else f.idleUntil = now + 1000;
    }
  }

  /** Bahçenin açık alanlarında rastgele bir gezinti noktası. */
  private randomWalkPoint(from: Point): Point | null {
    for (let attempt = 0; attempt < 10; attempt++) {
      const zone = WALK_ZONES[Math.floor(Math.random() * WALK_ZONES.length)];
      const p = { x: zone[0] + Math.random() * (zone[2] - zone[0]), y: zone[1] + Math.random() * (zone[3] - zone[1]) };
      if (Math.hypot(p.x - from.x, p.y - from.y) > 24 && !obstacles().some((r) => insideRect(p.x, p.y, r))) return p;
    }
    return null;
  }

  private arrive(now: number) {
    const f = this.farmer;
    const intent = f.intent;
    f.intent = null;
    if (intent === 'plant' && f.plantingTaskId) {
      const plant = this.latestField.get(f.plantingTaskId);
      f.facing = plant ? plantFacing(plant.plotIndex) : 'right';
      this.setMode('plant', now);
    } else if (intent === 'work' && this.working) {
      f.facing = plantFacing(this.workPlot);
      this.workStint = 3500 + Math.random() * 2500;
      this.setMode('work', now);
    } else if (intent === 'sit') {
      f.facing = 'down';
      this.setMode('sit', now);
      if (!this.resting) f.sitUntil = now + 6000 + Math.random() * 6000;
    } else {
      this.setMode('idle', now);
      f.idleUntil = now + 2500 + Math.random() * 5000;
      if (Math.random() < 0.5) f.facing = 'down';
    }
  }

  /** Bulunduğu yerden düz yürüyerek (engellere çarpmadan) varılabilen rastgele bir nokta seçer. */
  private pickChickTarget(c: Chick): Point | null {
    const total = WALK_ZONES.reduce((sum, [x1, y1, x2, y2]) => sum + (x2 - x1) * (y2 - y1), 0);
    for (let attempt = 0; attempt < 12; attempt++) {
      let r = Math.random() * total;
      let zone = WALK_ZONES[0];
      for (const z of WALK_ZONES) {
        r -= (z[2] - z[0]) * (z[3] - z[1]);
        if (r <= 0) { zone = z; break; }
      }
      const target = { x: zone[0] + Math.random() * (zone[2] - zone[0]), y: zone[1] + Math.random() * (zone[3] - zone[1]) };
      // Çok uzağa tek seferde koşmasın; kısa, minik adımlarla gezsin.
      if (Math.hypot(target.x - c.x, target.y - c.y) > 70) continue;
      if (walkPathClear(c, target)) return target;
    }
    return null;
  }

  private updateChicks(dt: number, now: number) {
    for (const c of this.chicks) {
      if (!c.target) {
        if (now < c.waitUntil) continue;
        c.target = this.pickChickTarget(c);
        if (!c.target) {
          c.waitUntil = now + 500;
          continue;
        }
      }
      const dx = c.target.x - c.x;
      const dy = c.target.y - c.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 1) {
        c.target = null;
        c.waitUntil = now + 800 + Math.random() * 3000;
        continue;
      }
      c.facingRight = dx > 0;
      c.x += (dx / dist) * 14 * dt;
      c.y += (dy / dist) * 14 * dt;
    }
  }

  private spawnDirt(x: number, y: number) {
    this.particles.push({ x: x + (Math.random() - 0.5) * 8, y, vx: (Math.random() - 0.5) * 30, vy: -30 - Math.random() * 20, life: 0.5, age: 0, color: SOIL_LIGHT, size: 1 });
  }

  private spawnWater(x: number, y: number) {
    this.particles.push({
      x: x + (Math.random() - 0.5) * 3, y, vx: (Math.random() - 0.5) * 12, vy: 10 + Math.random() * 10,
      life: 0.45, age: 0, color: Math.random() < 0.5 ? '#8fd6f5' : '#4aa6df', size: 1,
    });
  }

  /** Odaklanırken sulanacak sıradaki parsel: yakınlardan biri, tercihen ekili olan. */
  private nextWorkPlot(): number {
    const total = FIELD_COLUMNS * FIELD_ROWS;
    const planted = [...this.plants.values()].map((p) => p.plotIndex).filter((i) => i !== this.workPlot);
    if (planted.length && Math.random() < 0.7) return planted[Math.floor(Math.random() * planted.length)];
    let next = this.workPlot;
    while (next === this.workPlot) next = Math.floor(Math.random() * total);
    return next;
  }

  /** Çiftçi sulama kovası taşıyor mu? (odaklanma sırasında yürürken ve sularken) */
  private get carriesCan(): boolean {
    const f = this.farmer;
    return this.working && (f.mode === 'work' || (f.mode === 'walk' && f.intent === 'work'));
  }

  /** Kovanın ağzı (sularken suyun aktığı nokta) */
  private canSpout(): Point | null {
    const f = this.farmer;
    if (f.mode !== 'work') return null;
    const dir = f.facing === 'left' ? -1 : 1;
    return { x: f.x + dir * 12, y: f.y - 6 };
  }

  private spawnSparkle(x: number, y: number) {
    const colors = ['#fff6b0', '#ffd34d', '#ffffff', '#b8f28a'];
    this.particles.push({
      x: x + (Math.random() - 0.5) * 14,
      y: y + (Math.random() - 0.5) * 8,
      vx: (Math.random() - 0.5) * 20,
      vy: -40 - Math.random() * 30,
      life: 0.8,
      age: 0,
      color: colors[Math.floor(Math.random() * colors.length)],
      size: 1,
    });
  }

  // ---------------------------------------------------------------- çizim

  draw(ctx: CanvasRenderingContext2D, img: FarmImages, now: number) {
    ctx.imageSmoothingEnabled = false;
    if (!this.background) this.background = this.bakeBackground(img);
    ctx.drawImage(this.background, 0, 0);
    drawRiverFlow(ctx, RIVER.x, RIVER.w, SCENE_H, now, this.reducedMotion);

    type Drawable = { y: number; draw: () => void };
    const items: Drawable[] = [];
    for (const [frame, x, baseY, flip] of TREES) {
      items.push({ y: baseY - 2, draw: () => this.drawTree(ctx, img, frame, x, baseY, flip) });
    }
    items.push({ y: SIT_POINT.y - 1, draw: () => this.drawBenchBack(ctx) });
    items.push({ y: SIT_POINT.y + 1, draw: () => this.drawBenchFront(ctx) });
    items.push({ y: SIT_POINT.y + 1.5, draw: () => this.drawSittingLegs(ctx) });
    for (const p of this.plants.values()) {
      const r = plotRect(p.plotIndex);
      items.push({ y: r.y + 15, draw: () => this.drawCrop(ctx, img, p, now) });
    }
    for (const id of this.decorations) {
      items.push({ y: DECOR_SPOTS[id].baseY, draw: () => drawDecoration(ctx, id, now, { still: this.reducedMotion, hour: this.hour }) });
    }
    for (const c of this.chicks) items.push({ y: c.y, draw: () => this.drawChick(ctx, img, c, now) });
    items.push({ y: this.farmer.y, draw: () => this.drawFarmer(ctx, img, now) });
    items.push({ y: FIELD_OUTER.y + FIELD_OUTER.h - 1, draw: () => this.drawFenceBottom(ctx, img) });
    items.sort((a, b) => a.y - b.y).forEach((i) => i.draw());

    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;

    this.drawTimeOfDay(ctx);
    for (const id of this.decorations) drawDecorationLight(ctx, id, now, this.hour);
    this.drawCelebration(ctx, now);
    if (this.farmer.mode === 'sit' && this.resting) this.drawThoughtBubble(ctx, now);
  }

  /** Hareket etmeyen her şeyi bir kez ayrı bir tuvale çizer. */
  private bakeBackground(img: FarmImages): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = SCENE_W;
    canvas.height = SCENE_H;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    drawGrass(ctx, SCENE_W, SCENE_H);
    drawRiverBase(ctx, RIVER.x, RIVER.w, SCENE_H);
    // Kum yol: kapıdan aşağıya ve tarlanın geçidine
    drawSandRect(ctx, 46, 100, 13, SCENE_H - 100, 11);
    drawSandRect(ctx, 46, 115, 60, 13, 12);
    // Süslerin altında kalan çiçek ve taşlar çizilmez
    const covered = (x: number, y: number, w: number, h: number) =>
      this.decorations.some((id) => rectsOverlap([x, y, x + w, y + h], DECOR_SPOTS[id].footprint));
    for (const [x, y] of FLOWER_PATCHES) if (!covered(x - 2, y - 2, 12, 10)) drawFlowerPatch(ctx, x, y, x * 31 + y);
    FLOWER_CLUSTERS.forEach(([x, y], i) => !covered(x, y, 14, 12) && ctx.drawImage(makeFlowerCluster(i * 13 + 5), x, y));
    for (const [x, y, size] of ROCKS) if (!covered(x, y, size === 'big' ? 12 : 6, 8)) drawRock(ctx, x, y, size);
    // Ağaç gölgeleri (ağaçların kendisi y sırasına göre ayrıca çizilir)
    ctx.fillStyle = 'rgba(20,60,30,0.22)';
    for (const [frame, x, baseY] of TREES) {
      const w = frame === 3 ? 22 : 14;
      ctx.fillRect(x + 16 - w / 2, baseY - 2, w, 3);
      ctx.fillRect(x + 16 - w / 2 + 2, baseY + 1, w - 4, 1);
    }
    this.drawField(ctx, img);
    ctx.drawImage(img.house, HOUSE_RECT.sx, HOUSE_RECT.sy, HOUSE_RECT.w, HOUSE_RECT.h, HOUSE_POS.x, HOUSE_POS.y, HOUSE_RECT.w, HOUSE_RECT.h);
    for (const [x, y, color] of CRATES) drawCrate(ctx, x, y, color);
    drawBarrel(ctx, 64, 92);
    for (const [x, y, flowers] of BUSHES) ctx.drawImage(makeBush(x + y, flowers), x, y);
    return canvas;
  }

  private drawTree(ctx: CanvasRenderingContext2D, img: FarmImages, frame: 2 | 3, x: number, baseY: number, flip: boolean) {
    const sx = frame * TREE_RECT.w;
    const dy = baseY - 47;
    if (!flip) {
      ctx.drawImage(img.tree, sx, 0, TREE_RECT.w, TREE_RECT.h, x, dy, TREE_RECT.w, TREE_RECT.h);
      return;
    }
    ctx.save();
    ctx.translate(x + TREE_RECT.w, dy);
    ctx.scale(-1, 1);
    ctx.drawImage(img.tree, sx, 0, TREE_RECT.w, TREE_RECT.h, 0, 0, TREE_RECT.w, TREE_RECT.h);
    ctx.restore();
  }

  private drawField(ctx: CanvasRenderingContext2D, img: FarmImages) {
    // Sürülmüş toprak
    const w = FIELD_COLUMNS * 16;
    const h = FIELD_ROWS * 16;
    ctx.fillStyle = SOIL;
    ctx.fillRect(FIELD_INNER.x - 3, FIELD_INNER.y - 4, w + 6, h + 6);
    for (let r = 0; r < FIELD_ROWS; r++) {
      const y = FIELD_INNER.y + r * 16;
      ctx.fillStyle = SOIL_DARK;
      ctx.fillRect(FIELD_INNER.x - 1, y + 12, w + 2, 2);
      ctx.fillStyle = SOIL_LIGHT;
      ctx.fillRect(FIELD_INNER.x - 1, y + 3, w + 2, 1);
      for (let c = 0; c < FIELD_COLUMNS; c++) {
        ctx.fillStyle = SOIL_DARK;
        ctx.fillRect(PLOTS_X + c * 16 + 5 + ((r + c) % 3), y + 7, 1, 1);
      }
    }

    // Çitin üst ve yan kısımları (alt kısım varlıkların önünde çizilir)
    const tile = (part: readonly [number, number], x: number, y: number) =>
      ctx.drawImage(img.fence, part[0] * 16, part[1] * 16, 16, 16, x, y, 16, 16);
    const { x: fx, y: fy } = FIELD_OUTER;
    tile(FENCE.topLeft, fx, fy);
    for (let x = fx + 16; x < fx + FIELD_OUTER.w - 16; x += 16) tile(FENCE.top, x, fy);
    tile(FENCE.topRight, fx + FIELD_OUTER.w - 16, fy);
    for (let y = fy + 16; y < fy + FIELD_OUTER.h - 16; y += 16) {
      if (y !== GATE_ROW_Y) tile(FENCE.left, fx, y);
      tile(FENCE.right, fx + FIELD_OUTER.w - 16, y);
    }
  }

  private drawFenceBottom(ctx: CanvasRenderingContext2D, img: FarmImages) {
    const tile = (part: readonly [number, number], x: number, y: number) =>
      ctx.drawImage(img.fence, part[0] * 16, part[1] * 16, 16, 16, x, y, 16, 16);
    const y = FIELD_OUTER.y + FIELD_OUTER.h - 16;
    tile(FENCE.bottomLeft, FIELD_OUTER.x, y);
    for (let x = FIELD_OUTER.x + 16; x < FIELD_OUTER.x + FIELD_OUTER.w - 16; x += 16) tile(FENCE.bottom, x, y);
    tile(FENCE.bottomRight, FIELD_OUTER.x + FIELD_OUTER.w - 16, y);
  }

  private drawCrop(ctx: CanvasRenderingContext2D, img: FarmImages, p: DisplayedPlant, now: number) {
    const r = plotRect(p.plotIndex);
    const sx = p.stage * CROP_CELL_W;
    const sy = CROP_ROW[p.kind] * CROP_CELL_H;
    const dx = r.x;
    const dy = r.y + 16 - CROP_CELL_H;
    const age = now - p.shownAt;
    if (!this.reducedMotion && age >= 0 && age < 450) {
      const s = 0.4 + 0.6 * Math.sin((age / 450) * (Math.PI / 2)) + (age > 300 ? 0 : 0.08);
      const w = CROP_CELL_W * s;
      const h = CROP_CELL_H * s;
      ctx.drawImage(img.crops, sx, sy, CROP_CELL_W, CROP_CELL_H, dx + (CROP_CELL_W - w) / 2, r.y + 16 - h, w, h);
      return;
    }
    // Olgun ekinler rüzgârda çok hafif salınır
    const sway = !this.reducedMotion && p.isMature && Math.floor((now / 700 + p.plotIndex) % 4) === 0 ? 1 : 0;
    ctx.drawImage(img.crops, sx, sy, CROP_CELL_W, CROP_CELL_H, dx + sway, dy, CROP_CELL_W, CROP_CELL_H);
  }

  private drawFarmer(ctx: CanvasRenderingContext2D, img: FarmImages, now: number) {
    const f = this.farmer;
    const t = now - f.modeStarted;
    let sheet = img.farmerIdle;
    let frame = Math.floor(now / 250) % FARMER_IDLE_FRAMES;
    let facing = f.facing;
    let hop = 0;

    if (f.mode === 'walk') {
      sheet = img.farmerWalk;
      frame = Math.floor(now / 110) % FARMER_WALK_FRAMES;
    } else if (f.mode === 'plant' || f.mode === 'work') {
      // Eğilip toprağı eşeler gibi küçük bir aşağı-yukarı hareket
      hop = Math.floor(t / 180) % 2 === 0 ? 1 : 0;
      frame = 0;
    } else if (f.mode === 'dance') {
      hop = -Math.round(Math.abs(Math.sin(t / 160)) * 5);
      const step = Math.floor(t / 320) % 4;
      facing = (['left', 'down', 'right', 'down'] as Facing[])[step];
    } else if (f.mode === 'sit') {
      this.drawSittingFarmer(ctx, img);
      return;
    }
    if (f.mode === 'work') hop = 0; // sularken dik durur
    if (this.reducedMotion) frame = 0;

    const row = facing === 'down' ? 0 : facing === 'up' ? 1 : 2;
    const flip = facing === 'left'; // paketteki yan kareler sağa bakar; sola giderken aynalanır
    const dx = Math.round(f.x - FARMER_FRAME / 2);
    const dy = Math.round(f.y - FARMER_FEET_Y + hop);

    // Gölge
    ctx.fillStyle = 'rgba(30,60,30,0.25)';
    ctx.fillRect(Math.round(f.x) - 5, Math.round(f.y) - 1, 10, 2);
    ctx.save();
    if (flip) {
      ctx.translate(dx + FARMER_FRAME, dy);
      ctx.scale(-1, 1);
      ctx.drawImage(sheet, frame * FARMER_FRAME, row * FARMER_FRAME, FARMER_FRAME, FARMER_FRAME, 0, 0, FARMER_FRAME, FARMER_FRAME);
    } else {
      ctx.drawImage(sheet, frame * FARMER_FRAME, row * FARMER_FRAME, FARMER_FRAME, FARMER_FRAME, dx, dy, FARMER_FRAME, FARMER_FRAME);
    }
    ctx.restore();
    if (this.carriesCan) this.drawWateringCan(ctx, facing, f.mode === 'work', now);
  }

  /**
   * Sulama kovası çiftçinin elinde. Yan dönükken önde, aşağı bakarken sağ elinde durur.
   * Sularken öne eğilir ve ağzından su akar.
   */
  private drawWateringCan(ctx: CanvasRenderingContext2D, facing: Facing, pouring: boolean, now: number) {
    const f = this.farmer;
    const side = facing === 'left' ? -1 : 1;
    const swing = !pouring && !this.reducedMotion && f.mode === 'walk' ? Math.floor(now / 220) % 2 : 0;
    let x: number;
    let y: number;
    if (facing === 'left' || facing === 'right') {
      x = Math.round(f.x + side * (pouring ? 7 : 5)) - (side < 0 ? 9 : 0);
      y = Math.round(f.y - (pouring ? 11 : 9)) + swing;
    } else {
      x = Math.round(f.x + 5);
      y = Math.round(f.y - 9) + swing;
    }
    const sprite = pouring ? CAN_POUR : CAN;
    drawSprite(ctx, sprite, CAN_PALETTE, x, y, side < 0);
  }

  /**
   * Bankta oturan çiftçi: gövde oturağın üstünde, bacaklar oturağın önünden sarkar
   * (paketteki ayakta duran karenin üst yarısı + elle çizilmiş bükülmüş bacaklar).
   */
  private drawSittingFarmer(ctx: CanvasRenderingContext2D, img: FarmImages) {
    const f = this.farmer;
    const seatTop = BENCH.y + 9; // oturağın üst kenarı
    const waistRow = 21; // karede belin olduğu satır
    const dx = Math.round(f.x - FARMER_FRAME / 2);
    const dy = seatTop - waistRow;
    ctx.drawImage(img.farmerIdle, 0, 0, FARMER_FRAME, waistRow + 1, dx, dy, FARMER_FRAME, waistRow + 1);
  }

  /** Oturan çiftçinin bacakları: oturağın önünde çizilir (bankın ön tahtasının üstünde). */
  private drawSittingLegs(ctx: CanvasRenderingContext2D) {
    if (this.farmer.mode !== 'sit') return;
    const dx = Math.round(this.farmer.x - FARMER_FRAME / 2) + 12;
    drawSprite(ctx, SIT_LEGS, SIT_LEGS_PALETTE, dx, BENCH.y + 10);
  }

  private drawChick(ctx: CanvasRenderingContext2D, img: FarmImages, c: Chick, now: number) {
    const moving = c.target !== null && !this.reducedMotion;
    const frame = this.reducedMotion ? 0 : Math.floor(now / (moving ? 140 : 420) + c.phase * 4) % 4;
    // Paketteki sağa bakan satırda göz yok; sağa dönünce sola bakan kare aynalanır
    drawChickFrame(ctx, img.chick, frame, Math.round(c.x - 8), Math.round(c.y - 15), c.facingRight);
  }

  private drawBenchBack(ctx: CanvasRenderingContext2D) {
    const { x, y, w } = BENCH;
    ctx.fillStyle = WOOD_OUT;
    ctx.fillRect(x, y, w, 6);
    ctx.fillRect(x + 1, y + 6, 2, 6);
    ctx.fillRect(x + w - 3, y + 6, 2, 6);
    ctx.fillStyle = WOOD;
    ctx.fillRect(x + 1, y + 1, w - 2, 4);
    ctx.fillStyle = WOOD_LIGHT;
    ctx.fillRect(x + 1, y + 1, w - 2, 1);
  }

  private drawBenchFront(ctx: CanvasRenderingContext2D) {
    const { x, y, w } = BENCH;
    ctx.fillStyle = WOOD_OUT;
    ctx.fillRect(x - 1, y + 9, w + 2, 4);
    ctx.fillRect(x + 1, y + 13, 2, 4);
    ctx.fillRect(x + w - 3, y + 13, 2, 4);
    ctx.fillStyle = WOOD_LIGHT;
    ctx.fillRect(x, y + 10, w, 2);
    ctx.fillStyle = 'rgba(30,60,30,0.25)';
    ctx.fillRect(x, y + 17, w, 1);
  }

  private drawThoughtBubble(ctx: CanvasRenderingContext2D, now: number) {
    if (!this.reducedMotion && Math.floor(now / 3000) % 3 === 2) return; // arada kaybolur
    const bx = Math.round(this.farmer.x + 4);
    const by = Math.round(this.farmer.y - 34);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bx, by, 13, 7);
    ctx.fillRect(bx + 1, by - 1, 11, 9);
    ctx.fillRect(bx - 1, by + 8, 2, 2);
    ctx.fillStyle = '#4a3a2a';
    const dots = this.reducedMotion ? 3 : (Math.floor(now / 450) % 3) + 1;
    for (let i = 0; i < dots; i++) ctx.fillRect(bx + 3 + i * 3, by + 3, 1, 1);
  }

  private drawTimeOfDay(ctx: CanvasRenderingContext2D) {
    const h = this.hour;
    let tint: string | null = null;
    if (h >= 21 || h < 6) tint = 'rgba(25,35,80,0.35)';
    else if (h >= 19) tint = 'rgba(90,60,130,0.2)';
    else if (h >= 17) tint = 'rgba(255,160,80,0.12)';
    else if (h < 8) tint = 'rgba(255,200,150,0.1)';
    if (!tint) return;
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, SCENE_W, SCENE_H);
  }

  private drawCelebration(ctx: CanvasRenderingContext2D, now: number) {
    const phase = this.celebrationPhase(now);
    if (phase === 'none') return;
    const t = now - this.celebrationStart;
    if (phase === 'rain') {
      const fade = Math.min(1, t / 500, (3200 - t) / 500);
      ctx.fillStyle = `rgba(40,60,100,${0.28 * fade})`;
      ctx.fillRect(0, 0, SCENE_W, SCENE_H);
      ctx.fillStyle = `rgba(200,225,255,${0.85 * fade})`;
      for (const d of this.rainDrops) {
        ctx.fillRect(Math.round(d.x), Math.round(d.y), 1, 3);
      }
      return;
    }
    // Gökkuşağı (piksel piksel çizilen yay)
    const rt = this.reducedMotion ? 1000 : t - 3200;
    const alpha = Math.min(1, rt / 800, (this.reducedMotion ? 5000 - t : 6300 - rt) / 800) * 0.6;
    const colors = ['#e8574f', '#f39a3c', '#f7d04a', '#79c35a', '#5aa6e0', '#9b7be0'];
    const cx = SCENE_W / 2;
    const cy = 128;
    ctx.globalAlpha = Math.max(0, alpha);
    colors.forEach((color, i) => {
      const radius = 112 - i * 4;
      ctx.fillStyle = color;
      const steps = Math.ceil(Math.PI * radius);
      for (let s = 0; s <= steps; s++) {
        const a = Math.PI + (s / steps) * Math.PI;
        ctx.fillRect(Math.round(cx + Math.cos(a) * radius), Math.round(cy + Math.sin(a) * radius), 4, 4);
      }
    });
    ctx.globalAlpha = 1;
  }
}

/** Civciv karesi: sola bakan satır (gözlü) kullanılır; sağa bakarken aynalanır. */
export function drawChickFrame(ctx: CanvasRenderingContext2D, sheet: HTMLImageElement, frame: number, x: number, y: number, facingRight: boolean) {
  if (!facingRight) {
    ctx.drawImage(sheet, frame * CHICK_FRAME, 0, CHICK_FRAME, CHICK_FRAME, x, y, CHICK_FRAME, CHICK_FRAME);
    return;
  }
  ctx.save();
  ctx.translate(x + CHICK_FRAME, y);
  ctx.scale(-1, 1);
  ctx.drawImage(sheet, frame * CHICK_FRAME, 0, CHICK_FRAME, CHICK_FRAME, 0, 0, CHICK_FRAME, CHICK_FRAME);
  ctx.restore();
}

/** Sulama kovası (ağzı sağda) */
const CAN: Sprite = [
  '..ooo.....',
  '.o...o....',
  'oBBBBBo..o',
  'oBbBBBoooo',
  'oBBBBBo...',
  '.ooooo....',
];
/** Öne eğilmiş, su döken kova */
const CAN_POUR: Sprite = [
  '.ooo......',
  'o...o.....',
  'oBBBBo....',
  'oBbBBBo...',
  '.oBBBBBoo.',
  '..oooooBoo',
  '........o.',
];
const CAN_PALETTE = { o: '#1f3b4f', B: '#5fa8d3', b: '#a8dcf5' };

/** Oturan çiftçinin bükülmüş bacakları (paketteki tulumun renkleri) */
const SIT_LEGS: Sprite = [
  'JLLLNLLLJ',
  'JLLLJLLLJ',
  '.JLLJLLJ.',
  '.JLLJLLJ.',
  'JFFKJKFFJ',
  '.JJJ.JJJ.',
];
const SIT_LEGS_PALETTE = { J: 'rgb(28,10,24)', L: 'rgb(26,52,115)', N: 'rgb(31,31,56)', F: 'rgb(255,198,139)', K: 'rgb(239,123,85)' };
