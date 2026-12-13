/**
 * "Civcivi karşıya geçir" oyununun sahnesi: durum, güncelleme ve piksel çizim.
 * Kurallar crossingRules.ts'te; bu dosya yalnızca onları zaman içinde oynatır ve çizer.
 */
import chickUrl from '../../assets/farm/chick.png';
import cowUrl from '../../assets/farm/cow.png';
import cowMaleUrl from '../../assets/farm/cow-male.png';
import henUrl from '../../assets/farm/hen.png';
import { sounds } from '../../shared/sound';
import { PALETTE, drawFlowerPatch, seeded } from '../garden/sceneArt';
import { drawChickFrame } from '../garden/farmWorld';
import { drawPixelText, drawSprite, type Sprite } from '../../shared/pixelSprite';
import {
  FIELD_H,
  FIELD_W,
  GOAL_ROW,
  POINTS,
  ROWS,
  START,
  TILE,
  TURTLE_W,
  WAGON_W,
  buildLanes,
  collectCorn,
  crossed,
  difficultyFor,
  driftSpeed,
  evaluate,
  isGameOver,
  itemsAt,
  laneAt,
  loseLife,
  newRun,
  reachRow,
  step,
  touchesCorn,
  turtleState,
  type Lane,
  type Move,
  type Outcome,
  type RunState,
  type TurtleState,
} from './crossingRules';

export interface GameImages {
  chick: HTMLImageElement;
  cow: HTMLImageElement;
  cowMale: HTMLImageElement;
  hen: HTMLImageElement;
}

let loading: Promise<GameImages> | null = null;
export function loadGameImages(): Promise<GameImages> {
  if (loading) return loading;
  const load = (url: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Görsel yüklenemedi'));
      img.src = url;
    });
  loading = Promise.all([load(chickUrl), load(cowUrl), load(cowMaleUrl), load(henUrl)]).then(([chick, cow, cowMale, hen]) => ({ chick, cow, cowMale, hen }));
  loading.catch(() => (loading = null));
  return loading;
}

const MESSAGES: Record<'bumped' | 'splash', string[]> = {
  bumped: ['Pof! Bir inek önüne çıktı; bir can gitti.', 'Aman! Yolda dikkatli ol.'],
  splash: ['Şap! Suya düştü; bir can gitti.', 'Civciv ıslandı! Kütüklerin üstüne zıpla.'],
};

/** Her geçişten sonra neyin değiştiğini anlatan kısa not. */
function levelNote(crossings: number): string {
  switch (crossings) {
    case 1: return 'Kütükler kısaldı, her şey biraz hızlandı.';
    case 2: return 'Dikkat: kaplumbağalar dalıp çıkıyor!';
    case 3: return 'Yola bir saman arabası çıktı!';
    case 4: return 'Bir inek daha geldi, kütükler daha kısa.';
    case 5: return 'İkinci saman arabası da yolda!';
    default: return difficultyFor(crossings).speed < 2 ? 'Biraz daha hızlandı.' : 'En yüksek hızdasın!';
  }
}

interface Particle { x: number; y: number; vx: number; vy: number; age: number; life: number; color: string }
interface Popup { text: string; x: number; y: number; age: number; color: string }

/** Mısır ya yolda durur ya da bir kütüğün üstünde onunla birlikte kayar. */
interface Corn {
  row: number;
  x: number;
  /** Kütükteyse: şeritteki kütüğün sırası ve kütüğe göre konumu */
  float?: { index: number; dx: number };
  bornAt: number;
}

const CORN_LIFE = 9;
const ROAD_ROWS = [7, 8, 9, 10];

export type GameStatus = 'playing' | 'crossed' | 'bumped' | 'splash' | 'over';

export class CrossingGame {
  private t = 0;
  private chick = { x: START.col * TILE, row: START.row, hopStart: -1, facingRight: true };
  private status: GameStatus = 'playing';
  private statusAt = 0;
  private particles: Particle[] = [];
  private popups: Popup[] = [];
  private background: HTMLCanvasElement | null = null;
  private lanes: Lane[] = buildLanes(0);
  private corn: Corn | null = null;
  private nextCornAt = 3;
  run: RunState = newRun();

  onMessage: (message: string, kind: Outcome) => void = () => undefined;
  /** Puan, can ya da seviye her değiştiğinde */
  onRun: (run: RunState) => void = () => undefined;
  /** Son can da gidince bir kez çağrılır */
  onGameOver: (run: RunState) => void = () => undefined;

  get isOver() {
    return this.status === 'over';
  }

  /** Test ve hata ayıklama için: oyunu belirli bir seviyeye taşır. */
  debugSetLevel(crossings: number) {
    this.run = { ...this.run, crossings };
    this.lanes = buildLanes(crossings);
    this.onRun(this.run);
  }

  /** Yeni oyun: puan, canlar ve zorluk baştan. */
  restart() {
    this.run = newRun();
    this.lanes = buildLanes(0);
    this.corn = null;
    this.nextCornAt = this.t + 3;
    this.popups = [];
    this.resetChick();
    this.status = 'playing';
    this.onRun(this.run);
  }

  private resetChick() {
    this.chick = { x: START.col * TILE, row: START.row, hopStart: -1, facingRight: true };
  }

  private setRun(run: RunState) {
    this.run = run;
    this.onRun(run);
  }

  move(m: Move) {
    if (this.status !== 'playing') return;
    const next = step(this.chick, m);
    if (next.x === this.chick.x && next.row === this.chick.row) return;
    if (m === 'left') this.chick.facingRight = false;
    if (m === 'right') this.chick.facingRight = true;
    this.chick.x = next.x;
    this.chick.row = next.row;
    this.chick.hopStart = this.t;
    sounds.hop();
    if (next.row < this.run.furthestRow && next.row !== GOAL_ROW) {
      this.setRun(reachRow(this.run, next.row));
      this.popup(`+${POINTS.row}`, this.chick.x + 8, next.row * TILE - 2, '#ffffff');
    }
    this.check();
  }

  update(dt: number) {
    this.t += dt;
    if (this.status === 'playing') {
      this.chick.x += driftSpeed(this.lanes, this.chick.row) * dt;
      this.updateCorn();
      this.check();
    } else if (this.status !== 'over' && this.t - this.statusAt > (this.status === 'crossed' ? 1.4 : 1.0)) {
      if (isGameOver(this.run)) {
        this.status = 'over';
        sounds.gameOver();
        this.onGameOver(this.run);
      } else {
        this.resetChick();
        this.status = 'playing';
      }
    }
    this.particles = this.particles.filter((p) => {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 80 * dt;
      return p.age < p.life;
    });
    this.popups = this.popups.filter((p) => {
      p.age += dt;
      p.y -= 14 * dt;
      return p.age < 0.9;
    });
  }

  // ---- Mısır ----

  private cornX(corn: Corn): number | null {
    if (!corn.float) return corn.x;
    const lane = laneAt(this.lanes, corn.row);
    const item = lane && lane.kind === 'log' ? itemsAt(lane, this.t)[corn.float.index] : undefined;
    return item ? item.x + corn.float.dx : null;
  }

  private updateCorn() {
    if (this.corn && this.t - this.corn.bornAt > CORN_LIFE) {
      this.corn = null;
      this.nextCornAt = this.t + 2 + Math.random() * 3;
    }
    if (!this.corn && this.t >= this.nextCornAt) this.spawnCorn();
    if (!this.corn || this.corn.row !== this.chick.row) return;
    const x = this.cornX(this.corn);
    if (x === null || !touchesCorn(this.chick.x, x)) return;
    this.corn = null;
    this.nextCornAt = this.t + 3 + Math.random() * 4;
    this.setRun(collectCorn(this.run));
    sounds.corn();
    this.popup(`+${POINTS.corn}`, x + 4, this.chick.row * TILE - 2, '#ffe27a');
    this.burst(x + 4, this.chick.row * TILE + 8, ['#ffe27a', '#f5c22f', '#ffffff'], 8);
  }

  private spawnCorn() {
    const floatLanes = this.lanes.filter((l) => l.kind === 'log');
    if (Math.random() < 0.45 && floatLanes.length) {
      const lane = floatLanes[Math.floor(Math.random() * floatLanes.length)];
      const index = Math.floor(Math.random() * lane.items.length);
      const width = lane.items[index].width;
      this.corn = { row: lane.row, x: 0, float: { index, dx: Math.floor((width - 8) / 2) }, bornAt: this.t };
    } else {
      const row = ROAD_ROWS[Math.floor(Math.random() * ROAD_ROWS.length)];
      const col = 1 + Math.floor(Math.random() * (FIELD_W / TILE - 2));
      this.corn = { row, x: col * TILE + 4, bornAt: this.t };
    }
  }

  // ---- Sonuçlar ----

  private check() {
    const outcome = evaluate(this.lanes, this.chick.row, this.chick.x, this.t);
    if (outcome === 'ok') return;
    this.status = outcome;
    this.statusAt = this.t;
    const cx = this.chick.x + 8;
    const cy = this.chick.row * TILE + 8;
    if (outcome === 'crossed') {
      this.setRun(crossed(this.run));
      this.popup(`+${POINTS.crossing + POINTS.row}`, cx, cy - 10, '#ffe27a');
      this.lanes = buildLanes(this.run.crossings);
      this.corn = null;
      this.nextCornAt = this.t + 2.5;
      this.onMessage(`+${POINTS.crossing}! Civciv anne tavuğa kavuştu. ${levelNote(this.run.crossings)}`, 'crossed');
      sounds.crossed();
      this.burst(cx, cy, ['#fff6b0', '#ffd34d', '#ffffff', '#f7a8c4'], 18);
      return;
    }
    this.setRun(loseLife(this.run));
    const list = MESSAGES[outcome];
    const last = isGameOver(this.run);
    this.onMessage(last ? 'Canlar bitti! Oyun sona erdi.' : list[Math.floor(Math.random() * list.length)], outcome);
    if (outcome === 'bumped') {
      sounds.bump();
      this.burst(cx, cy, ['#ffe27a', '#ffd34d', '#ffffff'], 10);
    } else {
      sounds.splash();
      this.burst(cx, cy, [PALETTE.waterLight, PALETTE.foam, '#ffffff'], 14);
    }
  }

  private popup(text: string, x: number, y: number, color: string) {
    this.popups.push({ text, x: Math.min(FIELD_W - 10, Math.max(10, x)), y, age: 0, color });
  }

  private burst(x: number, y: number, colors: string[], n: number) {
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n;
      const v = 25 + Math.random() * 25;
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 25, age: 0, life: 0.7, color: colors[i % colors.length] });
    }
  }

  // ------------------------------------------------------------- çizim

  draw(ctx: CanvasRenderingContext2D, img: GameImages) {
    ctx.imageSmoothingEnabled = false;
    if (!this.background) this.background = bakeBackground();
    ctx.drawImage(this.background, 0, 0);
    this.drawWaterShimmer(ctx);

    for (const lane of this.lanes) {
      const y = lane.row * TILE;
      for (const it of itemsAt(lane, this.t)) {
        if (lane.kind === 'log') drawLog(ctx, Math.round(it.x), y, it.width);
        else if (lane.kind === 'turtle') drawTurtles(ctx, Math.round(it.x), y, it.width, lane.dir, turtleState(it.index, this.t), this.t);
      }
    }
    // Anne tavuk ve yuvası
    drawNest(ctx, 72, 2);
    const henFrame = Math.floor(this.t * 2.5) % 4;
    ctx.drawImage(img.hen, henFrame * 16, 0, 16, 16, 72, 0, 16, 16);

    if (this.corn) this.drawCorn(ctx, this.corn);

    // İnekler ve saman arabaları (alttan üste doğru, öndekiler sonra)
    for (const lane of [...this.lanes].reverse()) {
      if (lane.kind !== 'cow') continue;
      const sheet = lane.row % 2 === 0 ? img.cow : img.cowMale;
      const frame = Math.floor(this.t * 6 + lane.row) % 4;
      for (const it of itemsAt(lane, this.t)) {
        if (it.wagon) {
          drawWagon(ctx, Math.round(it.x), lane.row * TILE, lane.dir, this.t);
          continue;
        }
        const dx = Math.round(it.x) - 3;
        const dy = lane.row * TILE + TILE - 32 + 2;
        ctx.save();
        if (lane.dir > 0) {
          ctx.translate(dx + 32, dy);
          ctx.scale(-1, 1);
          ctx.drawImage(sheet, frame * 32, 0, 32, 32, 0, 0, 32, 32);
        } else {
          ctx.drawImage(sheet, frame * 32, 0, 32, 32, dx, dy, 32, 32);
        }
        ctx.restore();
      }
    }

    this.drawChick(ctx, img);
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
    }
    ctx.globalAlpha = 1;
    for (const p of this.popups) {
      ctx.globalAlpha = p.age < 0.6 ? 1 : Math.max(0, 1 - (p.age - 0.6) / 0.3);
      drawPixelText(ctx, p.text, p.x, p.y, p.color);
    }
    ctx.globalAlpha = 1;
    if (this.status === 'over') {
      ctx.fillStyle = 'rgba(20,30,40,0.45)';
      ctx.fillRect(0, 0, FIELD_W, FIELD_H);
    }
  }

  private drawCorn(ctx: CanvasRenderingContext2D, corn: Corn) {
    const x = this.cornX(corn);
    if (x === null) return;
    const age = this.t - corn.bornAt;
    // Kaybolmadan önce yanıp söner
    if (age > CORN_LIFE - 2 && Math.floor(this.t * 8) % 2) return;
    const bob = corn.float ? Math.round(Math.sin(this.t * 4)) : 0;
    const y = corn.row * TILE + 3 + bob;
    if (!corn.float) {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(Math.round(x) + 1, corn.row * TILE + 12, 6, 2);
    }
    drawSprite(ctx, CORN, CORN_PALETTE, x, y);
    // Parıltı
    if (Math.floor(this.t * 3) % 3 === 0) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(x) + 2, y + 2, 1, 1);
    }
  }

  private drawChick(ctx: CanvasRenderingContext2D, img: GameImages) {
    if (this.status === 'splash' || this.status === 'over') return; // suya düştü: yalnızca sıçrama görünür
    const hop = this.chick.hopStart >= 0 ? this.t - this.chick.hopStart : 1;
    const lift = hop < 0.14 ? Math.round(Math.sin((hop / 0.14) * Math.PI) * 4) : 0;
    const frame = this.status === 'playing' ? Math.floor(this.t * 5) % 4 : 0;
    const x = Math.round(this.chick.x);
    const y = this.chick.row * TILE - lift;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(x + 4, this.chick.row * TILE + 13, 8, 2);
    if (this.status === 'bumped') ctx.globalAlpha = Math.floor(this.t * 12) % 2 ? 0.35 : 1;
    drawChickFrame(ctx, img.chick, frame, x, y, this.chick.facingRight);
    ctx.globalAlpha = 1;
  }

  private drawWaterShimmer(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = PALETTE.waterLight;
    for (let row = 2; row <= 5; row++) {
      const dir = row % 2 === 0 ? 1 : -1;
      for (let i = 0; i < 4; i++) {
        const x = (((i * 47 + row * 31 + dir * this.t * 14) % (FIELD_W + 20)) + FIELD_W + 20) % (FIELD_W + 20) - 10;
        ctx.fillRect(Math.round(x), row * TILE + 4 + ((i * 5) % 9), 4, 1);
      }
    }
  }
}

const CORN: Sprite = [
  '...oo...',
  '..oYyo..',
  '.oYyYgo.',
  '.oyYygo.',
  '.oYyYgo.',
  '.oyYygo.',
  '..oYgo..',
  '.ogoogo.',
  '..o..o..',
];
const CORN_PALETTE = { o: '#7a4f14', Y: '#ffe27a', y: '#f5b82f', g: '#5aa346' };

/** Yandan kaplumbağa (sola bakar); sağa giden şeritte aynalanır. */
const TURTLE: Sprite = [
  '.....oooooo.....',
  '...ooSSsSSsoo...',
  '..oSSdSSdSSdSo..',
  '.oSdSSdSSdSSdSo.',
  'oooooooooooooooo',
  'okkoddddddddddo.',
  'okeko.okko.okko.',
  '.ooo..oooo..ooo.',
];
const TURTLE_PALETTE = { o: '#1f3b2a', S: '#7cc45a', s: '#a6dd73', d: '#3f8a45', k: '#c9d56a', e: '#1f2a1a' };

function drawTurtles(ctx: CanvasRenderingContext2D, x: number, rowY: number, width: number, dir: 1 | -1, state: TurtleState, t: number) {
  const count = Math.round(width / TURTLE_W);
  for (let i = 0; i < count; i++) {
    const tx = x + i * TURTLE_W;
    if (state === 'under') {
      // Su altında: yalnızca minik halkalar
      ctx.fillStyle = PALETTE.foam;
      const r = Math.floor(t * 4 + i) % 2;
      ctx.fillRect(tx + 4 - r, rowY + 9, 8 + r * 2, 1);
      ctx.fillRect(tx + 6, rowY + 7 - r, 1, 1);
      continue;
    }
    const sink = state === 'diving' ? 2 + (Math.floor(t * 6) % 2) : 0;
    ctx.fillStyle = 'rgba(10,40,70,0.3)';
    ctx.fillRect(tx + 1, rowY + 12, 14, 2);
    if (state === 'diving') ctx.globalAlpha = 0.75;
    drawSprite(ctx, TURTLE, TURTLE_PALETTE, tx, rowY + 4 + sink, dir > 0);
    ctx.globalAlpha = 1;
    // Su çizgisi
    ctx.fillStyle = PALETTE.waterLight;
    ctx.fillRect(tx + 1, rowY + 12, 14, 1);
  }
}

/** Saman yüklü tahta araba (40 piksel). */
function drawWagon(ctx: CanvasRenderingContext2D, x: number, rowY: number, dir: 1 | -1, t: number) {
  const front = dir > 0 ? x + WAGON_W - 2 : x;
  const y = rowY;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.fillRect(x + 2, y + 14, WAGON_W - 4, 2);
  // Ok (çeki demiri)
  ctx.fillStyle = PALETTE.woodDark;
  ctx.fillRect(dir > 0 ? front - 2 : front - 2, y + 10, 6, 2);
  // Kasa
  ctx.fillStyle = PALETTE.woodDark;
  ctx.fillRect(x + 2, y + 6, WAGON_W - 4, 7);
  ctx.fillStyle = PALETTE.wood;
  ctx.fillRect(x + 3, y + 7, WAGON_W - 6, 5);
  ctx.fillStyle = PALETTE.woodLight;
  ctx.fillRect(x + 3, y + 7, WAGON_W - 6, 1);
  ctx.fillStyle = PALETTE.woodDark;
  for (let i = 10; i < WAGON_W - 6; i += 9) ctx.fillRect(x + i, y + 7, 1, 5);
  // Saman yığını
  ctx.fillStyle = '#b8862e';
  ctx.fillRect(x + 4, y + 1, WAGON_W - 8, 6);
  ctx.fillRect(x + 7, y - 1, WAGON_W - 14, 2);
  ctx.fillStyle = '#f2d06b';
  ctx.fillRect(x + 5, y + 1, WAGON_W - 10, 5);
  ctx.fillRect(x + 8, y, WAGON_W - 16, 1);
  ctx.fillStyle = '#ffe9a3';
  for (let i = 7; i < WAGON_W - 8; i += 5) ctx.fillRect(x + i, y + 2 + (i % 3), 2, 1);
  ctx.fillStyle = '#d4a93c';
  for (let i = 9; i < WAGON_W - 8; i += 6) ctx.fillRect(x + i, y + 4, 1, 2);
  // Tekerlekler (dönen parmaklık)
  const spin = Math.floor(t * 8) % 2;
  for (const wx of [x + 6, x + WAGON_W - 13]) {
    ctx.fillStyle = '#3b2418';
    ctx.fillRect(wx, y + 10, 7, 6);
    ctx.fillRect(wx + 1, y + 9, 5, 8);
    ctx.fillStyle = '#8a5a36';
    ctx.fillRect(wx + 1, y + 10, 5, 6);
    ctx.fillStyle = '#3b2418';
    if (spin) ctx.fillRect(wx + 3, y + 10, 1, 6);
    else ctx.fillRect(wx + 1, y + 12, 5, 1);
    ctx.fillStyle = '#d9a066';
    ctx.fillRect(wx + 3, y + 12, 1, 1);
  }
}

function drawLog(ctx: CanvasRenderingContext2D, x: number, rowY: number, width: number) {
  const y = rowY + 3;
  const h = 10;
  ctx.fillStyle = 'rgba(10,40,70,0.35)';
  ctx.fillRect(x + 1, y + h - 1, width - 1, 2);
  ctx.fillStyle = PALETTE.woodDark;
  ctx.fillRect(x, y + 1, width, h - 2);
  ctx.fillRect(x + 1, y, width - 2, h);
  ctx.fillStyle = PALETTE.wood;
  ctx.fillRect(x + 1, y + 1, width - 2, h - 2);
  ctx.fillStyle = PALETTE.woodLight;
  ctx.fillRect(x + 2, y + 2, width - 4, 1);
  // Kabuk çizgileri
  ctx.fillStyle = PALETTE.woodDark;
  for (let i = 8; i < width - 6; i += 9) ctx.fillRect(x + i, y + 4 + (i % 3), 3, 1);
  // Uçlardaki halkalar
  for (const ex of [x + 1, x + width - 4]) {
    ctx.fillStyle = '#d9a066';
    ctx.fillRect(ex, y + 2, 3, h - 4);
    ctx.fillStyle = PALETTE.wood;
    ctx.fillRect(ex + 1, y + 4, 1, 2);
  }
}

function drawNest(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = '#9b6a3c';
  ctx.fillRect(x - 2, y + 11, 20, 4);
  ctx.fillStyle = '#c8935a';
  ctx.fillRect(x - 1, y + 11, 18, 2);
  ctx.fillStyle = '#7a4f2a';
  for (let i = 0; i < 18; i += 3) ctx.fillRect(x - 1 + i, y + 13, 2, 1);
}

/** Hareketsiz zemin: çimen, nehir, yol ve kenar süsleri (bir kez çizilir). */
function bakeBackground(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = FIELD_W;
  c.height = FIELD_H;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const rand = seeded(9);
  const rowY = (r: number) => r * TILE;

  for (let r = 0; r < ROWS; r++) {
    const kind = r <= 1 || r === 6 || r === 11 ? 'grass' : r <= 5 ? 'water' : 'road';
    for (let col = 0; col < FIELD_W / TILE; col++) {
      if (kind === 'grass') ctx.fillStyle = (r + col) % 2 ? PALETTE.grass : PALETTE.grassAlt;
      else if (kind === 'water') ctx.fillStyle = PALETTE.water;
      else ctx.fillStyle = (r + col) % 2 ? PALETTE.sand : '#e4c888';
      ctx.fillRect(col * TILE, rowY(r), TILE, TILE);
    }
    if (kind === 'grass') {
      for (let i = 0; i < 8; i++) {
        const x = Math.floor(rand() * FIELD_W);
        const y = rowY(r) + 3 + Math.floor(rand() * 10);
        ctx.fillStyle = PALETTE.grassDark;
        ctx.fillRect(x, y, 1, 2);
        ctx.fillRect(x + 2, y - 1, 1, 3);
      }
    }
    if (kind === 'road') {
      ctx.fillStyle = PALETTE.sandDark;
      for (let x = 4; x < FIELD_W; x += 22) ctx.fillRect(x + ((r * 7) % 11), rowY(r) + 7 + (r % 3), 3, 1);
    }
  }
  // Nehir kıyıları
  ctx.fillStyle = PALETTE.waterDark;
  ctx.fillRect(0, rowY(2), FIELD_W, 2);
  ctx.fillRect(0, rowY(6) - 2, FIELD_W, 2);
  ctx.fillStyle = PALETTE.grassDeep;
  ctx.fillRect(0, rowY(2) - 1, FIELD_W, 1);
  ctx.fillRect(0, rowY(6), FIELD_W, 1);
  // Yol kenarları
  ctx.fillStyle = PALETTE.sandDark;
  ctx.fillRect(0, rowY(7), FIELD_W, 1);
  ctx.fillRect(0, rowY(11) - 1, FIELD_W, 1);
  // Çiçekler
  for (const [x, y] of [[8, 4], [118, 6], [140, 20], [24, 100], [100, 98], [140, 102], [10, 182], [128, 180]] as const) {
    drawFlowerPatch(ctx, x, y, x * 13 + y);
  }
  // Başlangıçtaki küçük çit parçaları
  ctx.fillStyle = PALETTE.woodDark;
  for (const fx of [0, FIELD_W - 30]) {
    ctx.fillRect(fx + 2, rowY(11) + 6, 26, 2);
    ctx.fillRect(fx + 2, rowY(11) + 10, 26, 2);
    for (let p = 0; p < 30; p += 9) ctx.fillRect(fx + 2 + p, rowY(11) + 4, 3, 10);
  }
  return c;
}
