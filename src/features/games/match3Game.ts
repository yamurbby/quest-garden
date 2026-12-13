/**
 * "Üçlü hasat" sahnesi: kuralları (match3Rules.ts) animasyonla adım adım oynatır ve piksel olarak çizer.
 * Akış: bekle → yer değiştir → topla (patlama) → düş → yeni eşleşme varsa yine topla (zincir) → bekle.
 */
import cropsUrl from '../../assets/farm/spring-crops.png';
import chickUrl from '../../assets/farm/chick.png';
import { sounds } from '../../shared/sound';
import { drawPixelText, drawSprite, type Sprite } from '../../shared/pixelSprite';
import { PALETTE } from '../garden/sceneArt';
import {
  MAX_COMBO,
  MOVES,
  SIZE,
  collapse,
  createBoard,
  findMove,
  idCounter,
  inBounds,
  isAdjacent,
  isValidSwap,
  resolveBombSwap,
  resolveMatches,
  shuffle,
  swapTiles,
  type Board,
  type Pos,
  type ResolveResult,
  type Tile,
} from './match3Rules';

export interface Match3Images {
  crops: HTMLImageElement;
  chick: HTMLImageElement;
}

let loading: Promise<Match3Images> | null = null;
export function loadMatch3Images(): Promise<Match3Images> {
  if (loading) return loading;
  const load = (url: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Görsel yüklenemedi'));
      img.src = url;
    });
  loading = Promise.all([load(cropsUrl), load(chickUrl)]).then(([crops, chick]) => ({ crops, chick }));
  loading.catch(() => (loading = null));
  return loading;
}

/** Ürün türlerinin adları (ekran okuyucu ve ipuçları için) */
export const KIND_NAMES = ['Çilek', 'Pırasa', 'Patates', 'Havuç', 'Civciv', 'Lale'];

export const CELL = 18;
const PAD = 4;
export const CANVAS_SIZE = SIZE * CELL + PAD * 2;

const SWAP_T = 0.14;
const CLEAR_T = 0.24;
const GRAVITY = 900; // piksel/sn²
const HINT_AFTER = 7;

type Phase = 'idle' | 'swap' | 'swapBack' | 'clear' | 'fall' | 'over';

interface Particle { x: number; y: number; vx: number; vy: number; age: number; life: number; color: string }
interface Popup { text: string; x: number; y: number; age: number; color: string }

const KIND_COLORS = ['#e8433d', '#c8f0a0', '#c98a52', '#f08a2c', '#ffd34d', '#c78cf0'];

export class Match3Game {
  private t = 0;
  private ids = idCounter();
  private rand: () => number;
  board: Board;
  private phase: Phase = 'idle';
  private phaseAt = 0;
  private swapPair: [Pos, Pos] | null = null;
  private clearing: { pos: Pos; tile: Tile }[] = [];
  private fall = new Map<number, { offset: number; v: number }>();
  private cascade = 1;
  private particles: Particle[] = [];
  private popups: Popup[] = [];
  private lastInputAt = 0;
  private background: HTMLCanvasElement | null = null;

  score = 0;
  movesLeft = MOVES;
  selected: Pos | null = null;
  /** Klavye imleci (yalnızca klavye kullanılınca görünür) */
  cursor: Pos | null = null;

  onChange: () => void = () => undefined;
  onMessage: (text: string, kind: 'ok' | 'good' | 'great' | 'bad') => void = () => undefined;
  onGameOver: (score: number) => void = () => undefined;

  constructor(rand: () => number = Math.random) {
    this.rand = rand;
    this.board = createBoard(rand, this.ids);
    this.dropIn();
  }

  /** Taşlar tahtaya yukarıdan dökülür. */
  private dropIn() {
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
      this.fall.set(this.board[r][c]!.id, { offset: -(SIZE + 1) * CELL + r * 3, v: 0 });
    }
    this.phase = 'fall';
    this.cascade = 0;
  }

  get isOver() {
    return this.phase === 'over';
  }

  get isBusy() {
    return this.phase !== 'idle';
  }

  restart() {
    this.board = createBoard(this.rand, this.ids);
    this.score = 0;
    this.movesLeft = MOVES;
    this.selected = null;
    this.phase = 'idle';
    this.fall.clear();
    this.clearing = [];
    this.popups = [];
    this.lastInputAt = this.t;
    this.dropIn();
    this.onChange();
  }

  /** Test ve hata ayıklama için: geçerli bir hamle. */
  debugFindMove(): [Pos, Pos] | null {
    return findMove(this.board);
  }

  /** Test ve hata ayıklama için: kalan hamle sayısını değiştirir. */
  debugSetMoves(n: number) {
    this.movesLeft = n;
    this.onChange();
  }

  // ---- Girdi ----

  /** Tuval koordinatından (tuvalin kendi pikselleri) hücre */
  cellAt(x: number, y: number): Pos | null {
    const p = { r: Math.floor((y - PAD) / CELL), c: Math.floor((x - PAD) / CELL) };
    return inBounds(p) ? p : null;
  }

  /** Dokunma / tıklama: seç, komşuya dokununca yer değiştir. */
  tap(p: Pos) {
    if (this.phase !== 'idle') return;
    this.lastInputAt = this.t;
    if (this.selected && isAdjacent(this.selected, p)) {
      this.trySwap(this.selected, p);
      return;
    }
    this.selected = this.selected && this.selected.r === p.r && this.selected.c === p.c ? null : p;
    if (this.selected) sounds.hop();
    this.onChange();
  }

  /** Kaydırma: bir taştan komşusuna doğru. */
  swipe(from: Pos, dir: 'up' | 'down' | 'left' | 'right') {
    const to = { r: from.r + (dir === 'up' ? -1 : dir === 'down' ? 1 : 0), c: from.c + (dir === 'left' ? -1 : dir === 'right' ? 1 : 0) };
    if (!inBounds(to)) return;
    this.lastInputAt = this.t;
    this.trySwap(from, to);
  }

  /** Klavye: oklar imleci gezdirir; seçiliyken ok, o yöndeki komşuyla değiştirir. */
  key(k: 'up' | 'down' | 'left' | 'right' | 'select' | 'cancel') {
    if (this.phase === 'over') return;
    this.lastInputAt = this.t;
    if (!this.cursor) this.cursor = { r: Math.floor(SIZE / 2), c: Math.floor(SIZE / 2) };
    if (k === 'cancel') {
      this.selected = null;
    } else if (k === 'select') {
      if (this.phase === 'idle') this.tap(this.cursor);
    } else if (this.selected && this.phase === 'idle') {
      const from = this.selected;
      this.swipe(from, k);
    } else {
      const next = { r: this.cursor.r + (k === 'up' ? -1 : k === 'down' ? 1 : 0), c: this.cursor.c + (k === 'left' ? -1 : k === 'right' ? 1 : 0) };
      if (inBounds(next)) this.cursor = next;
    }
    this.onChange();
  }

  private trySwap(a: Pos, b: Pos) {
    if (this.phase !== 'idle' || this.movesLeft <= 0) return;
    this.selected = null;
    this.swapPair = [a, b];
    this.phase = isValidSwap(this.board, a, b) ? 'swap' : 'swapBack';
    this.phaseAt = this.t;
    if (this.cursor) this.cursor = b;
    this.onChange();
  }

  // ---- Akış ----

  update(dt: number) {
    this.t += dt;
    const elapsed = this.t - this.phaseAt;
    switch (this.phase) {
      case 'swap':
        if (elapsed >= SWAP_T) this.applySwap();
        break;
      case 'swapBack':
        if (elapsed >= SWAP_T * 2) {
          this.phase = 'idle';
          this.swapPair = null;
          sounds.nope();
          this.onMessage('Bu ikisi bir şey eşleştirmiyor.', 'bad');
        }
        break;
      case 'clear':
        if (elapsed >= CLEAR_T) this.startFall();
        break;
      case 'fall':
        this.updateFall(dt);
        break;
    }
    this.particles = this.particles.filter((p) => {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 90 * dt;
      return p.age < p.life;
    });
    this.popups = this.popups.filter((p) => {
      p.age += dt;
      p.y -= 12 * dt;
      return p.age < 1;
    });
  }

  private applySwap() {
    const [a, b] = this.swapPair!;
    this.swapPair = null;
    this.board = swapTiles(this.board, a, b);
    this.movesLeft--;
    this.cascade = 1;
    const result = resolveBombSwap(this.board, a, b) ?? resolveMatches(this.board, 1, this.ids, [a, b]);
    if (result) this.startClear(result);
    else this.settle();
    this.onChange();
  }

  private startClear(result: ResolveResult) {
    this.clearing = result.cleared;
    this.board = result.board;
    this.score += result.points;
    this.phase = 'clear';
    this.phaseAt = this.t;

    const hadSpecial = result.cleared.some((c) => c.tile.special) || result.created.length > 0;
    if (hadSpecial) sounds.special();
    else sounds.match(this.cascade);

    // Puan baloncuğu: toplananların ortasında
    const cx = result.cleared.reduce((s, c) => s + c.pos.c, 0) / Math.max(1, result.cleared.length);
    const cy = result.cleared.reduce((s, c) => s + c.pos.r, 0) / Math.max(1, result.cleared.length);
    this.popups.push({ text: `+${result.points}`, x: PAD + cx * CELL + CELL / 2, y: PAD + cy * CELL + 4, age: 0, color: this.cascade > 1 ? '#ffe27a' : '#ffffff' });
    if (this.cascade > 1) this.popups.push({ text: `${Math.min(this.cascade, MAX_COMBO)}x`, x: PAD + cx * CELL + CELL / 2, y: PAD + cy * CELL - 4, age: 0, color: '#ff9ec4' });

    for (const c of result.cleared) {
      const color = c.tile.special === 'bomb' ? '#ffffff' : KIND_COLORS[c.tile.kind] ?? '#ffffff';
      this.burst(PAD + c.pos.c * CELL + CELL / 2, PAD + c.pos.r * CELL + CELL / 2, color, 5);
    }

    const created = result.created.map((p) => this.board[p.r][p.c]!);
    const plainMessages = ['Güzel hasat!', 'Sepet doluyor.', 'Tam isabet!', 'Böyle devam!'];
    if (created.some((t) => t.special === 'bomb')) this.onMessage('Gökkuşağı tohumu! Bir ürünle yer değiştir, o türün hepsini toplar.', 'great');
    else if (created.length) this.onMessage('Çapa yaptın! Toplanınca bütün sırayı temizler.', 'great');
    else if (this.cascade >= 3) this.onMessage(`Harika zincir! ${Math.min(this.cascade, MAX_COMBO)} kat puan.`, 'great');
    else if (this.cascade === 2) this.onMessage('Zincir! Puanlar ikiye katlandı.', 'good');
    else if (result.cleared.some((c) => c.tile.special)) this.onMessage('Özel ürün patladı!', 'great');
    else this.onMessage(plainMessages[Math.floor(this.rand() * plainMessages.length)], 'ok');
    this.onChange();
  }

  private startFall() {
    const before = this.board;
    const rowOf = new Map<number, number>();
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
      const t = before[r][c];
      if (t) rowOf.set(t.id, r);
    }
    const { board, spawned } = collapse(before, this.rand, this.ids);
    const spawnRow = new Map(spawned.map((s) => [s.id, -(s.order + 1)]));
    this.board = board;
    this.clearing = [];
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
      const t = board[r][c]!;
      const from = rowOf.get(t.id) ?? spawnRow.get(t.id) ?? r;
      if (from !== r) this.fall.set(t.id, { offset: (from - r) * CELL, v: 0 });
    }
    this.phase = 'fall';
    this.phaseAt = this.t;
  }

  private updateFall(dt: number) {
    for (const [id, f] of this.fall) {
      f.v += GRAVITY * dt;
      f.offset = Math.min(0, f.offset + f.v * dt);
      if (f.offset >= 0) this.fall.delete(id);
    }
    if (this.fall.size) return;
    this.cascade++;
    const result = resolveMatches(this.board, this.cascade, this.ids);
    if (result) this.startClear(result);
    else this.settle();
  }

  /** Taşlar durdu: oyun bitti mi, hamle kaldı mı? */
  private settle() {
    this.phase = 'idle';
    this.phaseAt = this.t;
    this.lastInputAt = this.t;
    if (this.movesLeft <= 0) {
      this.phase = 'over';
      sounds.gameOver();
      this.onGameOver(this.score);
    } else if (!findMove(this.board)) {
      this.board = shuffle(this.board, this.rand);
      this.onMessage('Hamle kalmamıştı; ürünler karıştırıldı.', 'ok');
    }
    this.onChange();
  }

  private burst(x: number, y: number, color: string, n: number) {
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n + this.rand();
      const v = 20 + this.rand() * 30;
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, age: 0, life: 0.5, color: i % 2 ? '#ffffff' : color });
    }
  }

  // ------------------------------------------------------------- çizim

  draw(ctx: CanvasRenderingContext2D, img: Match3Images) {
    ctx.imageSmoothingEnabled = false;
    if (!this.background) this.background = bakeBoard();
    ctx.drawImage(this.background, 0, 0);

    const hint = this.phase === 'idle' && this.t - this.lastInputAt > HINT_AFTER ? findMove(this.board) : null;

    // Seçim ve imleç
    if (this.selected) this.drawCellFrame(ctx, this.selected, '#ffe27a', true);

    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
      const tile = this.board[r][c];
      if (!tile) continue;
      let x = PAD + c * CELL + 1;
      let y = PAD + r * CELL + 1 + (this.fall.get(tile.id)?.offset ?? 0);
      // Yer değiştirme animasyonu
      if (this.swapPair && (this.phase === 'swap' || this.phase === 'swapBack')) {
        const [a, b] = this.swapPair;
        const isA = a.r === r && a.c === c;
        const isB = b.r === r && b.c === c;
        if (isA || isB) {
          const other = isA ? b : a;
          const e = this.t - this.phaseAt;
          // Geçerli değişimde sonuna kadar gider; geçersizde yarıya kadar gidip geri döner
          const k = this.phase === 'swap'
            ? Math.min(1, e / SWAP_T)
            : 0.45 * (1 - Math.abs(2 * Math.min(1, e / (SWAP_T * 2)) - 1));
          x += (other.c - c) * CELL * k;
          y += (other.r - r) * CELL * k;
        }
      }
      // İpucu: geçerli bir hamlenin taşları hafifçe sallanır
      if (hint && ((hint[0].r === r && hint[0].c === c) || (hint[1].r === r && hint[1].c === c))) {
        y += Math.round(Math.sin(this.t * 10) * 1.2);
      }
      const selected = this.selected?.r === r && this.selected?.c === c;
      if (y < PAD - CELL) continue;
      this.drawTile(ctx, img, tile, Math.round(x), Math.round(y), selected);
    }

    // Toplanan taşlar küçülerek kaybolur
    const k = Math.min(1, (this.t - this.phaseAt) / CLEAR_T);
    for (const c of this.clearing) {
      const size = Math.max(2, Math.round(16 * (1 - k)));
      const x = PAD + c.pos.c * CELL + 1 + (16 - size) / 2;
      const y = PAD + c.pos.r * CELL + 1 + (16 - size) / 2;
      ctx.save();
      ctx.globalAlpha = 1 - k * 0.6;
      ctx.translate(Math.round(x), Math.round(y));
      ctx.scale(size / 16, size / 16);
      this.drawTile(ctx, img, c.tile, 0, 0, false);
      ctx.restore();
      if (c.tile.special === 'row' || c.tile.special === 'col') this.drawBeam(ctx, c.pos, c.tile.special, k);
    }

    // Tahtanın üstünden düşen taşlar çerçevenin dışında görünmesin
    ctx.fillStyle = '#4f7a3a';
    ctx.fillRect(0, 0, CANVAS_SIZE, PAD - 1);
    ctx.fillStyle = '#3d6a2e';
    ctx.fillRect(0, PAD - 1, CANVAS_SIZE, 1);

    if (this.cursor && this.phase !== 'over') this.drawCellFrame(ctx, this.cursor, '#ffffff', false);

    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
    }
    ctx.globalAlpha = 1;
    for (const p of this.popups) {
      ctx.globalAlpha = p.age < 0.7 ? 1 : Math.max(0, 1 - (p.age - 0.7) / 0.3);
      drawPixelText(ctx, p.text, p.x, p.y, p.color);
    }
    ctx.globalAlpha = 1;
    if (this.phase === 'over') {
      ctx.fillStyle = 'rgba(20,30,40,0.45)';
      ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    }
  }

  private drawCellFrame(ctx: CanvasRenderingContext2D, p: Pos, color: string, filled: boolean) {
    const x = PAD + p.c * CELL;
    const y = PAD + p.r * CELL;
    if (filled) {
      ctx.fillStyle = 'rgba(255,226,122,0.35)';
      ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
    }
    const blink = Math.floor(this.t * 3) % 2 === 0;
    ctx.fillStyle = color;
    const len = 4;
    for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + CELL - 1, y, -1, 1], [x, y + CELL - 1, 1, -1], [x + CELL - 1, y + CELL - 1, -1, -1]] as const) {
      ctx.fillRect(dx > 0 ? cx : cx - len + 1, cy, len, 1);
      ctx.fillRect(cx, dy > 0 ? cy : cy - len + 1, 1, len);
    }
    if (!filled && blink) {
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
    }
  }

  private drawTile(ctx: CanvasRenderingContext2D, img: Match3Images, tile: Tile, x: number, y: number, selected: boolean) {
    if (tile.special === 'bomb') {
      drawRainbowSeed(ctx, x, y, this.t);
      return;
    }
    if (tile.special === 'row' || tile.special === 'col') {
      // Çapa: ürünün arkasında nabız gibi atan altın bir zemin
      ctx.fillStyle = `rgba(255,214,90,${(0.35 + 0.2 * Math.sin(this.t * 7)).toFixed(2)})`;
      ctx.fillRect(x, y + 1, 16, 14);
      ctx.fillRect(x + 1, y, 14, 16);
    }
    if (tile.kind <= 2) {
      // Paketteki hasat simgeleri (çilek, pırasa, patates); seçiliyken beyaz kenarlı hâli
      const col = selected ? 12 : 8;
      ctx.drawImage(img.crops, col * 16, tile.kind * 32 + 16, 16, 16, x, y, 16, 16);
    } else if (tile.kind === 4) {
      const frame = selected ? Math.floor(this.t * 6) % 4 : 0;
      ctx.drawImage(img.chick, frame * 16, 0, 16, 16, x, y, 16, 16);
    } else if (tile.kind === 3) {
      // Soğan patatese çok benzediği için tahtada havuç kullanılır (elle çizildi)
      drawSprite(ctx, CARROT, CARROT_PALETTE, x, y);
      if (selected) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + 4, y + 9, 1, 2);
      }
    } else {
      drawSprite(ctx, TULIP, TULIP_PALETTE, x, y);
      if (selected) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + 7, y, 2, 1);
      }
    }
    if (tile.special === 'row' || tile.special === 'col') drawHoeMark(ctx, x, y, tile.special, this.t);
  }

  private drawBeam(ctx: CanvasRenderingContext2D, p: Pos, dir: 'row' | 'col', k: number) {
    ctx.fillStyle = `rgba(255,246,176,${(0.8 * (1 - k)).toFixed(2)})`;
    if (dir === 'row') ctx.fillRect(PAD, PAD + p.r * CELL + 6, SIZE * CELL, 6);
    else ctx.fillRect(PAD + p.c * CELL + 6, PAD, 6, SIZE * CELL);
  }
}

/** Lale (paketteki ürünlerle aynı kalın koyu çerçeveli tarzda) */
const TULIP: Sprite = [
  '................',
  '....o..oo..o....',
  '...oPo.oPo.oPo..',
  '...oPPoPPPoPPo..',
  '...oPpPPPPPpPo..',
  '...oPpPPPPPpPo..',
  '....oPPPPPPPo...',
  '....oPPppPPPo...',
  '.....oPPPPPo....',
  '......ooGoo.....',
  '...oo...oGo.....',
  '..oGGo..oGo.oo..',
  '...oGGooGooGGo..',
  '....ooGGGGGGo...',
  '......ooGGoo....',
  '........oo......',
];
const TULIP_PALETTE = { o: '#3b1f3f', P: '#c78cf0', p: '#e8c4ff', G: '#4f9e48' };

const CARROT: Sprite = [
  '..........oo.oo.',
  '.........oGgoGgo',
  '.........oGGGgo.',
  '.......ooooGGo..',
  '......oLLOOoo...',
  '.....oLOOdOo....',
  '....oLOOOOOo....',
  '....oOOdOOo.....',
  '...oLOOOOdo.....',
  '...oOOdOOo......',
  '..oLOOOOo.......',
  '..oOOOdo........',
  '.oOOOOo.........',
  '.oOOoo..........',
  '.ooo............',
  '................',
];
const CARROT_PALETTE = { o: '#5a2a14', O: '#f08a2c', L: '#ffb35c', d: '#c9621c', G: '#4f9e48', g: '#7cc45a' };

/** Çapa işareti: özel ürünün köşesinde yanıp sönen küçük oklar */
function drawHoeMark(ctx: CanvasRenderingContext2D, x: number, y: number, dir: 'row' | 'col', t: number) {
  const on = Math.floor(t * 4) % 2 === 0;
  ctx.fillStyle = on ? '#ffffff' : '#ffe27a';
  ctx.strokeStyle = 'transparent';
  if (dir === 'row') {
    // ◀ ▶
    ctx.fillRect(x, y + 7, 1, 2); ctx.fillRect(x + 1, y + 6, 1, 4);
    ctx.fillRect(x + 15, y + 7, 1, 2); ctx.fillRect(x + 14, y + 6, 1, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(x + 2, y + 7, 12, 2);
  } else {
    ctx.fillRect(x + 7, y, 2, 1); ctx.fillRect(x + 6, y + 1, 4, 1);
    ctx.fillRect(x + 7, y + 15, 2, 1); ctx.fillRect(x + 6, y + 14, 4, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(x + 7, y + 2, 2, 12);
  }
}

/** Gökkuşağı tohumu: renk bantları kayan, parlayan yuvarlak bir tohum */
function drawRainbowSeed(ctx: CanvasRenderingContext2D, x: number, y: number, t: number) {
  const colors = ['#ff6b6b', '#ffb347', '#ffe27a', '#8fe3b4', '#6ec6ff', '#c78cf0'];
  const shift = Math.floor(t * 6);
  const cx = x + 8;
  const cy = y + 8;
  const R = 7;
  // Dış hale
  ctx.fillStyle = `rgba(255,255,255,${(0.25 + 0.15 * Math.sin(t * 6)).toFixed(2)})`;
  for (let dy = -R - 1; dy <= R; dy++) {
    const half = Math.floor(Math.sqrt(Math.max(0, (R + 1) * (R + 1) - dy * dy)));
    ctx.fillRect(cx - half, cy + dy, half * 2, 1);
  }
  for (let dy = -R; dy < R; dy++) {
    const half = Math.floor(Math.sqrt(R * R - (dy + 0.5) * (dy + 0.5)));
    // Koyu çerçeve
    ctx.fillStyle = '#3b1f3f';
    ctx.fillRect(cx - half, cy + dy, half * 2, 1);
    // İç: 2 piksellik renk bantları
    const inner = half - 1;
    if (inner > 0 && dy > -R && dy < R - 1) {
      ctx.fillStyle = colors[(Math.floor((dy + R) / 2) + shift) % colors.length];
      ctx.fillRect(cx - inner, cy + dy, inner * 2, 1);
    }
  }
  // Parlama
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cx - 4, cy - 4, 2, 1);
  ctx.fillRect(cx - 5, cy - 3, 1, 2);
  if (Math.floor(t * 3) % 3 === 0) {
    ctx.fillRect(x + 14, y, 1, 3);
    ctx.fillRect(x + 13, y + 1, 3, 1);
  }
}

/** Tahta: çimen çerçeve içinde ekili toprak parselleri (bir kez çizilir) */
function bakeBoard(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = CANVAS_SIZE;
  c.height = CANVAS_SIZE;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#4f7a3a';
  ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  ctx.fillStyle = '#3d6a2e';
  ctx.fillRect(PAD - 1, PAD - 1, SIZE * CELL + 2, SIZE * CELL + 2);
  for (let r = 0; r < SIZE; r++) for (let col = 0; col < SIZE; col++) {
    const x = PAD + col * CELL;
    const y = PAD + r * CELL;
    ctx.fillStyle = (r + col) % 2 ? PALETTE.soil : '#94603a';
    ctx.fillRect(x, y, CELL, CELL);
    ctx.fillStyle = PALETTE.soilDark;
    ctx.fillRect(x, y + CELL - 1, CELL, 1);
    ctx.fillRect(x + CELL - 1, y, 1, CELL);
    ctx.fillStyle = PALETTE.soilLight;
    ctx.fillRect(x + 3, y + 5, 2, 1);
    ctx.fillRect(x + 11, y + 12, 2, 1);
  }
  return c;
}
