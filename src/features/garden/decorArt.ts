/**
 * Bahçe süslerinin piksel çizimleri (paketin renkleriyle uyumlu, elle çizildi).
 * Her çizim (x, tabanY) noktasına göre yapılır: x sol kenar, tabanY süsün yere bastığı satır.
 */
import { drawSprite, type Sprite } from '../../shared/pixelSprite';
import type { DecorationId } from './decorations';
import { PALETTE } from './sceneArt';

type Ctx = CanvasRenderingContext2D;

const OUT = 'rgb(74,33,35)';
const WOOD = 'rgb(138,54,37)';
const WOOD_LIGHT = 'rgb(174,73,36)';
const STRAW = '#f2d06b';
const STRAW_DARK = '#c99a3a';
const RED = '#d4553f';
const RED_DARK = '#9c3a2e';

function shadow(ctx: Ctx, x: number, y: number, w: number) {
  ctx.fillStyle = PALETTE.shadow;
  ctx.fillRect(x + 1, y - 1, w - 2, 2);
  ctx.fillRect(x + 3, y + 1, w - 6, 1);
}

// ---- Korkuluk ----
const SCARECROW: Sprite = [
  '......ooooo......',
  '.....oHHhHHo.....',
  '.....oHHHHHo.....',
  '...ooHHHHHHHoo...',
  '..oHHHhHHHhHHHo..',
  '...ooFFFFFFFoo...',
  '....oFeFFFeFo....',
  '....oFFFFFFFo....',
  '....oFFmmmFFo....',
  '.....oFFFFFo.....',
  '.oooooRrRRrRooooo',
  'oYRRRRRrRRrRRRRRY',
  'oYoooRRrRRrRRoooY',
  '.Y..oRRrRRrRRo..Y',
  '....orrrrrrrro...',
  '....oRRrRRrRRo...',
  '....oooYPYYooo...',
  '.....YYoPoYY.....',
  '.......oPo.......',
  '.......oPo.......',
  '.......oPo.......',
  '.......oPo.......',
  '.......oPo.......',
  '......ooPoo......',
];
const SCARECROW_PAL = {
  o: OUT, H: STRAW_DARK, h: STRAW, F: '#ecd6a4', e: '#3b2418', m: '#9c6b3e',
  R: RED, r: RED_DARK, Y: STRAW, P: '#8a5a36',
};

function drawScarecrow(ctx: Ctx, x: number, baseY: number, now: number) {
  shadow(ctx, x + 3, baseY, 11);
  // Rüzgârda hafifçe sallanan saman uçları
  const sway = Math.round(Math.sin(now / 700));
  drawSprite(ctx, SCARECROW, SCARECROW_PAL, x, baseY - SCARECROW.length + 1);
  ctx.fillStyle = STRAW;
  ctx.fillRect(x + sway, baseY - 13, 1, 2);
  ctx.fillRect(x + 16 + sway, baseY - 13, 1, 2);
}

// ---- Kuş evi ----
const BIRDHOUSE: Sprite = [
  '.....oo.....',
  '....oRRo....',
  '...oRRRRo...',
  '..oRRrrRRo..',
  '.oRRrRRrRRo.',
  'oooooooooooo',
  '.oWWWWWWWWo.',
  '.oWwWooWwWo.',
  '.oWWo..oWWo.',
  '.oWWWooWWWo.',
  '.oWwWWWWwWo.',
  '.oWWWWWWWWo.',
  '..oooooooo..',
  '.....oPo....',
  '.....oPo....',
  '.....oPo....',
  '.....oPo....',
  '.....oPo....',
  '.....oPo....',
  '.....oPo....',
  '.....oPo....',
  '....ooPoo...',
];
const BIRDHOUSE_PAL = { o: OUT, R: '#4a90c8', r: '#7cc0ea', W: '#e8b56a', w: '#f6d394', P: '#8a5a36' };

function drawBirdhouse(ctx: Ctx, x: number, baseY: number, now: number) {
  shadow(ctx, x + 2, baseY, 9);
  const top = baseY - BIRDHOUSE.length + 1;
  drawSprite(ctx, BIRDHOUSE, BIRDHOUSE_PAL, x, top);
  // Ara sıra çatıya küçük bir kuş konar
  const cycle = (now / 1000) % 14;
  if (cycle < 8) {
    const hop = cycle % 2 < 0.15 ? 1 : 0;
    const bx = x + 7;
    const by = top - 3 - hop;
    ctx.fillStyle = OUT;
    ctx.fillRect(bx, by, 4, 3);
    ctx.fillStyle = '#e8743b';
    ctx.fillRect(bx + 1, by, 2, 2);
    ctx.fillStyle = '#ffd34d';
    ctx.fillRect(bx - 1, by + 1, 1, 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bx + 1, by, 1, 1);
  }
}

// ---- Ördekli gölet ----
const DUCK: Sprite = [
  '..oo....',
  '.oWWo...',
  'BoWeo...',
  '.oWWWooo',
  '..oWWWWo',
  '..ooooo.',
];
const DUCK_PAL = { o: '#5a4a3a', W: '#ffffff', e: '#1f2a1a', B: '#f2a43a' };

function drawPond(ctx: Ctx, x: number, baseY: number, now: number, still: boolean) {
  const w = 36;
  const h = 15;
  const top = baseY - h + 1;
  const rows = (inset: number) => {
    const out: [number, number][] = [];
    for (let r = inset; r < h - inset; r++) {
      const t = (r + 0.5 - h / 2) / (h / 2 - inset);
      const half = Math.round((w / 2 - inset * 1.6) * Math.sqrt(Math.max(0, 1 - t * t)));
      out.push([r, half]);
    }
    return out;
  };
  const fill = (inset: number, color: string) => {
    ctx.fillStyle = color;
    for (const [r, half] of rows(inset)) ctx.fillRect(x + w / 2 - half, top + r, half * 2, 1);
  };
  fill(0, PALETTE.rockDark);
  fill(1, PALETTE.rock);
  fill(2, PALETTE.waterDark);
  fill(3, PALETTE.water);
  // Kenar taşları
  ctx.fillStyle = PALETTE.rockLight;
  for (const [dx, dy] of [[6, 2], [14, 0], [25, 1], [32, 5], [3, 9], [10, 13], [22, 13], [30, 11]] as const) ctx.fillRect(x + dx, top + dy, 2, 1);
  // Nilüfer yaprağı ve çiçeği
  ctx.fillStyle = PALETTE.leafDark;
  ctx.fillRect(x + 23, top + 8, 5, 3);
  ctx.fillStyle = PALETTE.leaf;
  ctx.fillRect(x + 24, top + 8, 3, 2);
  ctx.fillStyle = '#f7a8c4';
  ctx.fillRect(x + 25, top + 7, 2, 1);
  // Su parıltısı
  const glint = still ? 0 : Math.floor(now / 400) % 6;
  ctx.fillStyle = PALETTE.waterLight;
  ctx.fillRect(x + 9 + glint, top + 5, 4, 1);
  ctx.fillRect(x + 16 - glint / 2, top + 10, 3, 1);
  // Ördek göletin içinde yavaşça gidip gelir
  const swim = still ? 0.5 : (Math.sin(now / 2600) + 1) / 2;
  const dx = Math.round(6 + swim * 12);
  const bob = still ? 0 : Math.round(Math.sin(now / 350) * 0.6);
  const facingLeft = !still && Math.cos(now / 2600) > 0;
  drawSprite(ctx, DUCK, DUCK_PAL, x + dx, top + 3 + bob, !facingLeft);
  ctx.fillStyle = PALETTE.foam;
  ctx.fillRect(x + dx, top + 9, 8, 1);
}

// ---- Arı kovanı ----
const SKEP: Sprite = [
  '...oooo...',
  '..oYYYYo..',
  '.oyyyyyyo.',
  '.oYYYYYYo.',
  'oyyyyyyyyo',
  'oYYYYYYYYo',
  'oyyyddyyyo',
  'oYYdddDYYo',
  'oooooooooo',
];
const SKEP_PAL = { o: '#7a4f14', Y: STRAW, y: STRAW_DARK, d: '#3b2418', D: '#5a3a1a' };

function drawBeehives(ctx: Ctx, x: number, baseY: number, now: number, still: boolean) {
  shadow(ctx, x, baseY, 26);
  // Tahta sehpa
  ctx.fillStyle = OUT;
  ctx.fillRect(x, baseY - 4, 26, 3);
  ctx.fillRect(x + 2, baseY - 2, 2, 3);
  ctx.fillRect(x + 22, baseY - 2, 2, 3);
  ctx.fillStyle = WOOD_LIGHT;
  ctx.fillRect(x + 1, baseY - 4, 24, 1);
  drawSprite(ctx, SKEP, SKEP_PAL, x + 1, baseY - 13);
  drawSprite(ctx, SKEP, SKEP_PAL, x + 14, baseY - 13);
  // Uçuşan arılar
  for (let i = 0; i < 4; i++) {
    const a = (still ? i * 1.6 : now / (500 + i * 90)) + i * 1.7;
    const bx = Math.round(x + 13 + Math.cos(a) * (8 + i * 2));
    const by = Math.round(baseY - 16 + Math.sin(a * 1.3) * 4);
    ctx.fillStyle = '#ffd34d';
    ctx.fillRect(bx, by, 2, 1);
    ctx.fillStyle = '#2a1a10';
    ctx.fillRect(bx + 1, by, 1, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillRect(bx, by - 1, 1, 1);
  }
}

// ---- Köpek kulübesi ----
const DOGHOUSE: Sprite = [
  '..........oo..........',
  '........ooRRoo........',
  '......ooRRrrRRoo......',
  '....ooRRrrRRrrRRoo....',
  '..ooRRrrRRrrRRrrRRoo..',
  'ooRRRRRRRRRRRRRRRRRRoo',
  'oooooooooooooooooooooo',
  '.oWwWWWWWoooWWWWWwWWo.',
  '.oWwWWWWoDDDoWWWWwWWo.',
  '.oWwWWWoDDDDDoWWWwWWo.',
  '.oWwWWWoDDDDDoWWWwWWo.',
  '.oWwWWWoDDDDDoWWWwWWo.',
  '.oWwWWWoDDDDDoWWWwWWo.',
  '.oWwWWWoDDDDDoWWWwWWo.',
  '.oooooooooooooooooooo.',
];
const DOGHOUSE_PAL = { o: OUT, R: RED, r: RED_DARK, W: WOOD_LIGHT, w: WOOD, D: '#2a1712' };
const DOG: Sprite = [
  'oo...oo',
  'oEoooEo',
  'oEWWWEo',
  '.oWeWeo',
  '.oWWWWo',
  '.ooNNoo',
];
const DOG_PAL = { o: '#3b2418', E: '#8a5a36', W: '#e8c08a', e: '#1f1410', N: '#1f1410' };

function drawDoghouse(ctx: Ctx, x: number, baseY: number, now: number, still: boolean) {
  shadow(ctx, x, baseY, 24);
  const top = baseY - DOGHOUSE.length + 1;
  drawSprite(ctx, DOGHOUSE, DOGHOUSE_PAL, x, top);
  // Kapıdan bakan köpek; arada bir kafasını kaldırır
  const peek = still ? 0 : Math.floor(now / 1800) % 4 === 0 ? -1 : 0;
  drawSprite(ctx, DOG, DOG_PAL, x + 7, top + 9 + peek);
  // Mama kabı ve kemik
  ctx.fillStyle = '#4a90c8';
  ctx.fillRect(x + 22, baseY - 2, 5, 2);
  ctx.fillStyle = '#2f6a9a';
  ctx.fillRect(x + 22, baseY - 1, 5, 1);
  ctx.fillStyle = '#c87a42';
  ctx.fillRect(x + 23, baseY - 3, 3, 1);
}

// ---- Bahçe feneri ----
const LANTERN: Sprite = [
  '..ooo..',
  '.ooooo.',
  'oMMMMMo',
  'oGLLLGo',
  'oGLlLGo',
  'oGLLLGo',
  'oMMMMMo',
  '.ooooo.',
  '...o...',
  '..oPo..',
  '..oPo..',
  '..oPo..',
  '..oPo..',
  '..oPo..',
  '..oPo..',
  '..oPo..',
  '..oPo..',
  '.ooPoo.',
  'oMMMMMo',
];
const LANTERN_OFF = { o: '#2b2b33', M: '#4b4b58', G: '#9fb3c0', L: '#d6e4ea', l: '#ffffff', P: '#3a3a44' };
const LANTERN_ON = { ...LANTERN_OFF, G: '#ffcf6b', L: '#ffe9a3', l: '#ffffff' };

function drawLantern(ctx: Ctx, x: number, baseY: number, hour: number) {
  shadow(ctx, x, baseY, 8);
  const top = baseY - LANTERN.length + 1;
  const lit = hour >= 19 || hour < 6;
  drawSprite(ctx, LANTERN, lit ? LANTERN_ON : LANTERN_OFF, x, top);
}

/** Akşam olunca fenerin ışığı (gece karartmasının üstüne çizilir). */
export function drawDecorationLight(ctx: Ctx, id: DecorationId, now: number, hour: number): void {
  if (id !== 'fener' || !(hour >= 19 || hour < 6)) return;
  const { x, baseY } = DECOR_SPOTS.fener;
  const top = baseY - LANTERN.length + 1;
  const cx = x + 3.5;
  const cy = top + 4.5;
  const pulse = Math.sin(now / 500) * 0.02;
  // Piksel piksel yumuşayan yuvarlak ışık halesi
  for (const [r, a] of [[14, 0.07], [10, 0.08], [6, 0.12]] as const) {
    ctx.fillStyle = `rgba(255,210,120,${(a + pulse).toFixed(3)})`;
    for (let dy = -r; dy <= r; dy++) {
      const half = Math.floor(Math.sqrt(r * r - dy * dy));
      ctx.fillRect(Math.round(cx - half), Math.round(cy + dy), half * 2, 1);
    }
  }
  ctx.fillStyle = 'rgba(255,233,163,0.9)';
  ctx.fillRect(x + 2, top + 3, 3, 3);
}

// ---- El arabası ----
const WHEELBARROW: Sprite = [
  '....OoOo.oOo..........',
  '..oOOOOoOOOOo.........',
  'ooooooooooooooo.......',
  'oGGGGGGGGGGGGGo.......',
  '.oGgGGGGGGGgGo.ooooooo',
  '..oGGGGGGGGGoo.oo.....',
  '...ooooooooooo........',
  '..oKKo...oo...........',
  '.oKkkKo..oo...........',
  '.oKkkKo..oo...........',
  '..oKKo...oo...........',
  '...oo.................',
];
const WHEELBARROW_PAL = { o: OUT, O: '#f08a2c', G: '#5aa346', g: '#7cc45a', K: '#3b2418', k: '#8a8f99' };

function drawWheelbarrow(ctx: Ctx, x: number, baseY: number) {
  shadow(ctx, x, baseY, 22);
  drawSprite(ctx, WHEELBARROW, WHEELBARROW_PAL, x, baseY - WHEELBARROW.length + 1);
}

// ---- Çiçek tarhı ----
function drawFlowerBed(ctx: Ctx, x: number, baseY: number, now: number, still: boolean) {
  const w = 28;
  shadow(ctx, x, baseY, w);
  // Tahta kasa
  ctx.fillStyle = OUT;
  ctx.fillRect(x, baseY - 6, w, 6);
  ctx.fillStyle = WOOD;
  ctx.fillRect(x + 1, baseY - 5, w - 2, 4);
  ctx.fillStyle = WOOD_LIGHT;
  ctx.fillRect(x + 1, baseY - 5, w - 2, 1);
  ctx.fillStyle = OUT;
  for (let i = 7; i < w - 2; i += 7) ctx.fillRect(x + i, baseY - 4, 1, 3);
  // Toprak
  ctx.fillStyle = PALETTE.soilDark;
  ctx.fillRect(x + 1, baseY - 7, w - 2, 2);
  // Çiçekler (renkleri sırayla)
  const colors = ['#f25c78', '#ffd34d', '#b18cf0', '#ffffff', '#f2a43a', '#f7a8c4'];
  for (let i = 0; i < 6; i++) {
    const fx = x + 3 + i * 4;
    const sway = still ? 0 : Math.round(Math.sin(now / 900 + i) * 0.6);
    const fy = baseY - 11 - (i % 2) * 2;
    ctx.fillStyle = PALETTE.leafDark;
    ctx.fillRect(fx + 1, fy + 2, 1, baseY - 7 - fy - 2);
    ctx.fillStyle = PALETTE.leaf;
    ctx.fillRect(fx + 2, fy + 4, 1, 1);
    ctx.fillStyle = colors[i];
    ctx.fillRect(fx + sway, fy + 1, 3, 1);
    ctx.fillRect(fx + 1 + sway, fy, 1, 3);
    ctx.fillStyle = '#ffe27a';
    ctx.fillRect(fx + 1 + sway, fy + 1, 1, 1);
  }
}

export interface DecorSpot {
  id: DecorationId;
  x: number;
  baseY: number;
  /** Çiftçinin ve civcivlerin yürüyemeyeceği alan ve altında çiçek çizilmeyecek alan: x1, y1, x2, y2 */
  footprint: [number, number, number, number];
}

/** Süslerin bahçedeki yerleri (yürüme yollarına ve tarlaya değmez). */
export const DECOR_SPOTS: Record<DecorationId, DecorSpot> = {
  korkuluk: { id: 'korkuluk', x: 103, baseY: 70, footprint: [102, 56, 121, 72] },
  kusEvi: { id: 'kusEvi', x: 79, baseY: 72, footprint: [78, 60, 91, 73] },
  golet: { id: 'golet', x: 62, baseY: 151, footprint: [60, 135, 100, 153] },
  kovan: { id: 'kovan', x: 196, baseY: 47, footprint: [194, 36, 224, 49] },
  kulube: { id: 'kulube', x: 8, baseY: 125, footprint: [7, 110, 32, 127] },
  fener: { id: 'fener', x: 37, baseY: 114, footprint: [35, 104, 46, 116] },
  elArabasi: { id: 'elArabasi', x: 133, baseY: 70, footprint: [131, 57, 156, 72] },
  tarh: { id: 'tarh', x: 160, baseY: 50, footprint: [158, 38, 190, 52] },
};

export function drawDecoration(ctx: Ctx, id: DecorationId, now: number, opts: { still: boolean; hour: number }): void {
  const { x, baseY } = DECOR_SPOTS[id];
  switch (id) {
    case 'korkuluk': return drawScarecrow(ctx, x, baseY, opts.still ? 0 : now);
    case 'kusEvi': return drawBirdhouse(ctx, x, baseY, opts.still ? 0 : now);
    case 'golet': return drawPond(ctx, x, baseY, now, opts.still);
    case 'kovan': return drawBeehives(ctx, x, baseY, now, opts.still);
    case 'kulube': return drawDoghouse(ctx, x, baseY, now, opts.still);
    case 'fener': return drawLantern(ctx, x, baseY, opts.hour);
    case 'elArabasi': return drawWheelbarrow(ctx, x, baseY);
    case 'tarh': return drawFlowerBed(ctx, x, baseY, now, opts.still);
  }
}
