/**
 * Kodla çizilen piksel süslemeler: ağaçlar, çalılar, kasa, kaya, kum yol, nehir.
 * Renkler Tiny Farm RPG paketinin paletine yakın seçildi ki sahne tek parça görünsün.
 * Her şey bir kez küçük tuvallere çizilip önbelleğe alınır.
 */

export const PALETTE = {
  grass: '#79bf56',
  grassAlt: '#74b951',
  grassDark: '#5aa346',
  grassDeep: '#3d8a3d',
  outline: '#25503a',
  leafDark: '#347a3f',
  leaf: '#4f9e48',
  leafLight: '#7cc45a',
  leafShine: '#a6dd73',
  pineDark: '#245c45',
  pine: '#2f7a52',
  pineLight: '#4a9c62',
  trunk: '#7a4a2a',
  trunkDark: '#4a2a1a',
  sand: '#e9cf93',
  sandDark: '#cfae6c',
  sandLight: '#f6e2b1',
  soil: '#8b5a36',
  soilDark: '#6e4429',
  soilLight: '#a26c43',
  water: '#4aa6df',
  waterDark: '#2f7cbf',
  waterLight: '#8fd6f5',
  foam: '#e8f8ff',
  rock: '#9aa0a8',
  rockDark: '#6b717b',
  rockLight: '#c4c9cf',
  wood: '#a0522d',
  woodDark: '#5a2d1c',
  woodLight: '#c87a42',
  shadow: 'rgba(20,60,30,0.28)',
};

type Ctx = CanvasRenderingContext2D;

function makeCanvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

/** Basit, tekrarlanabilir sözde rastgele sayı üreteci. */
export function seeded(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Daireler birleşiminden oluşan, kenarı koyu çizgili, üstü aydınlık piksel yaprak kümesi. */
function blob(
  ctx: Ctx,
  w: number,
  h: number,
  circles: [number, number, number][],
  colors: { outline: string; dark: string; mid: string; light: string; shine?: string },
  seed: number,
) {
  const inside = (x: number, y: number) => circles.some(([cx, cy, r]) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r);
  const top = Math.min(...circles.map(([, cy, r]) => cy - r));
  const bottom = Math.max(...circles.map(([, cy, r]) => cy + r));
  const rand = seeded(seed);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!inside(x + 0.5, y + 0.5)) continue;
      const edge = !inside(x - 0.5, y + 0.5) || !inside(x + 1.5, y + 0.5) || !inside(x + 0.5, y - 0.5) || !inside(x + 0.5, y + 1.5);
      const t = (y - top) / Math.max(1, bottom - top);
      let color = edge ? colors.outline : t < 0.35 ? colors.light : t < 0.72 ? colors.mid : colors.dark;
      // Yaprak dokusu: küçük koyu/açık benekler
      if (!edge && rand() < 0.14) color = t < 0.5 ? colors.mid : colors.dark;
      if (!edge && colors.shine && t < 0.34 && rand() < 0.2) color = colors.shine;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

const FLOWER_COLORS = ['#ffffff', '#f7a8c4', '#ffd84a', '#b9a3ff'];

export function makeBush(seed: number, withFlowers: boolean): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(16, 13);
  ctx.fillStyle = PALETTE.shadow;
  ctx.fillRect(2, 11, 12, 2);
  blob(ctx, 16, 12, [[8, 6, 5.5], [4.5, 8, 4], [11.5, 8, 4]], { outline: PALETTE.outline, dark: PALETTE.leafDark, mid: PALETTE.leaf, light: PALETTE.leafLight }, seed);
  if (withFlowers) {
    const rand = seeded(seed * 7);
    const color = FLOWER_COLORS[Math.floor(rand() * FLOWER_COLORS.length)];
    for (let i = 0; i < 4; i++) {
      const x = 3 + Math.floor(rand() * 10);
      const y = 3 + Math.floor(rand() * 6);
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
      ctx.fillStyle = '#fff3a8';
      ctx.fillRect(x, y + 1, 1, 0);
    }
  }
  return c;
}

/** Küçük çiçek öbeği (çimen üstü). */
export function drawFlowerPatch(ctx: Ctx, x: number, y: number, seed: number) {
  const rand = seeded(seed);
  const color = FLOWER_COLORS[Math.floor(rand() * FLOWER_COLORS.length)];
  const spots = [[0, 0], [3, 1], [1, 3], [5, 3], [3, 4]];
  for (const [dx, dy] of spots) {
    if (rand() < 0.2) continue;
    ctx.fillStyle = PALETTE.grassDeep;
    ctx.fillRect(x + dx, y + dy + 1, 1, 1);
    ctx.fillStyle = color;
    ctx.fillRect(x + dx, y + dy, 1, 1);
  }
}

export function drawRock(ctx: Ctx, x: number, y: number, size: 'small' | 'big') {
  const w = size === 'big' ? 10 : 6;
  const h = size === 'big' ? 7 : 4;
  ctx.fillStyle = PALETTE.shadow;
  ctx.fillRect(x, y + h - 1, w + 1, 2);
  ctx.fillStyle = PALETTE.rockDark;
  ctx.fillRect(x, y + 1, w, h - 1);
  ctx.fillRect(x + 1, y, w - 2, h);
  ctx.fillStyle = PALETTE.rock;
  ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = PALETTE.rockLight;
  ctx.fillRect(x + 1, y + 1, Math.ceil(w / 2) - 1, 1);
}

/** Ürün dolu tahta kasa (sebze rengi verilebilir). */
export function drawCrate(ctx: Ctx, x: number, y: number, produce: string) {
  ctx.fillStyle = PALETTE.shadow;
  ctx.fillRect(x + 1, y + 10, 13, 2);
  ctx.fillStyle = PALETTE.woodDark;
  ctx.fillRect(x, y + 2, 14, 9);
  ctx.fillStyle = PALETTE.wood;
  ctx.fillRect(x + 1, y + 5, 12, 5);
  ctx.fillStyle = PALETTE.woodLight;
  ctx.fillRect(x + 1, y + 5, 12, 1);
  ctx.fillRect(x + 1, y + 8, 12, 1);
  // Ürünler
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = produce;
    ctx.fillRect(x + 1 + i * 2, y + 2 + (i % 2), 2, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(x + 1 + i * 2, y + 2 + (i % 2), 1, 1);
  }
}

export function drawBarrel(ctx: Ctx, x: number, y: number) {
  ctx.fillStyle = PALETTE.shadow;
  ctx.fillRect(x, y + 11, 11, 2);
  ctx.fillStyle = PALETTE.woodDark;
  ctx.fillRect(x + 1, y, 9, 12);
  ctx.fillRect(x, y + 2, 11, 8);
  ctx.fillStyle = PALETTE.wood;
  ctx.fillRect(x + 1, y + 2, 9, 8);
  ctx.fillStyle = PALETTE.woodLight;
  ctx.fillRect(x + 2, y + 2, 2, 8);
  ctx.fillStyle = '#8a8f96';
  ctx.fillRect(x, y + 3, 11, 1);
  ctx.fillRect(x, y + 8, 11, 1);
}

/** Kenarları hafif dalgalı kum yol parçası (dikdörtgen). */
export function drawSandRect(ctx: Ctx, x: number, y: number, w: number, h: number, seed: number) {
  const rand = seeded(seed);
  ctx.fillStyle = PALETTE.sandDark;
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = PALETTE.sand;
  ctx.fillRect(x, y, w, h);
  // Dalgalı kenar: kenarlarda rastgele çimen/kum pikselleri
  for (let i = 0; i < (w + h) * 0.6; i++) {
    const onH = rand() < w / (w + h);
    const px = onH ? x + Math.floor(rand() * w) : rand() < 0.5 ? x - 1 : x + w;
    const py = onH ? (rand() < 0.5 ? y - 1 : y + h) : y + Math.floor(rand() * h);
    ctx.fillStyle = rand() < 0.5 ? PALETTE.grass : PALETTE.sand;
    ctx.fillRect(px, py, 1, 1);
  }
  for (let i = 0; i < (w * h) / 28; i++) {
    ctx.fillStyle = rand() < 0.5 ? PALETTE.sandLight : PALETTE.sandDark;
    ctx.fillRect(x + Math.floor(rand() * w), y + Math.floor(rand() * h), 1, 1);
  }
}

/** Çimen zemini: hafif kareli ton farkı + düzenli küçük ot tutamları. */
export function drawGrass(ctx: Ctx, w: number, h: number) {
  for (let ty = 0; ty < h; ty += 16) {
    for (let tx = 0; tx < w; tx += 16) {
      ctx.fillStyle = ((tx + ty) / 16) % 2 === 0 ? PALETTE.grass : PALETTE.grassAlt;
      ctx.fillRect(tx, ty, 16, 16);
    }
  }
  const rand = seeded(42);
  for (let ty = 0; ty < h; ty += 12) {
    for (let tx = 0; tx < w; tx += 14) {
      if (rand() < 0.45) continue;
      const x = tx + Math.floor(rand() * 10);
      const y = ty + Math.floor(rand() * 8);
      ctx.fillStyle = PALETTE.grassDark;
      ctx.fillRect(x, y, 1, 2);
      ctx.fillRect(x + 2, y - 1, 1, 3);
      ctx.fillStyle = PALETTE.grassDeep;
      ctx.fillRect(x + 1, y + 1, 1, 1);
    }
  }
}

/** Nehrin sabit kısmı (kıyılar ve su). */
export function drawRiverBase(ctx: Ctx, x: number, w: number, h: number) {
  ctx.fillStyle = PALETTE.grassDeep;
  ctx.fillRect(x - 3, 0, 2, h);
  ctx.fillStyle = PALETTE.sandDark;
  ctx.fillRect(x - 1, 0, 1, h);
  ctx.fillStyle = PALETTE.waterDark;
  ctx.fillRect(x, 0, w, h);
  ctx.fillStyle = PALETTE.water;
  ctx.fillRect(x + 2, 0, w - 2, h);
}

/** Nehrin hareketli kısmı: akan parıltılar ve üstte küçük şelale. */
export function drawRiverFlow(ctx: Ctx, x: number, w: number, h: number, t: number, still: boolean) {
  const offset = still ? 0 : (t / 40) % 24;
  ctx.fillStyle = PALETTE.waterLight;
  for (let y = -24; y < h; y += 24) {
    for (let i = 0; i < 3; i++) {
      const lx = x + 4 + i * 8 + ((y / 24 + i) % 2) * 3;
      ctx.fillRect(lx, Math.round(y + offset + i * 7), 3, 1);
    }
  }
  // Şelale: üst kısımda köpüklü dikey çizgiler
  const fall = still ? 0 : Math.floor(t / 90) % 4;
  for (let i = 0; i < w - 2; i += 2) {
    ctx.fillStyle = (i / 2 + fall) % 4 === 0 ? PALETTE.foam : PALETTE.waterLight;
    ctx.fillRect(x + 2 + i, 0, 1, 18);
  }
  drawFallFoam(ctx, x, w, 18, t, still);
}

/** Şelalenin dibinde kabaran köpük, sıçrayan damlalar ve akıntıya karışan köpük izleri. */
function drawFallFoam(ctx: Ctx, x: number, w: number, base: number, t: number, still: boolean) {
  // Dalgalı köpük şeridi: her sütunda yüksekliği zamanla değişir
  for (let i = 1; i < w; i++) {
    const wave = still ? 1 : (Math.sin(i * 1.3 + t / 300) + Math.sin(i * 0.7 - t / 470) + 2) * 0.8;
    const h = 1 + Math.round(wave);
    ctx.fillStyle = PALETTE.foam;
    ctx.fillRect(x + i, base - 1, 1, h + 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + i, base - 1 + ((i + Math.floor(t / 200)) % 3 === 0 ? 1 : 0), 1, 1);
  }
  // Kabarıp sönen köpük kabarcıkları
  const bubbles: [number, number][] = [[2, 3], [7, 4], [12, 3], [17, 4], [21, 3], [4, 5], [10, 6], [15, 5], [20, 6], [8, 8], [14, 8]];
  bubbles.forEach(([bx, by], i) => {
    if (bx > w - 3) return;
    const pulse = still ? 1 : Math.round((Math.sin(t / 240 + i * 1.7) + 1) * 0.75);
    const size = 1 + pulse; // 1–2 piksel (bazen 3)
    ctx.fillStyle = PALETTE.foam;
    ctx.fillRect(x + 1 + bx, base + by, size + 1, size);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 1 + bx, base + by, 1, 1);
  });
  // Akıntıya karışan köpük izleri
  const drift = still ? 0 : (t / 70) % 14;
  ctx.fillStyle = 'rgba(232,248,255,0.8)';
  for (let i = 0; i < 3; i++) {
    const ly = base + 8 + ((i * 5 + drift) % 14);
    ctx.fillRect(x + 3 + i * 7, Math.round(ly), 3 + (i % 2), 1);
  }
  // Sıçrayan damlalar
  if (still) return;
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 5; i++) {
    const p = (t / 650 + i * 0.21) % 1;
    const dx = x + 3 + i * 5 + Math.round(p * 3 * (i % 2 ? 1 : -1));
    const dy = base - Math.round(Math.sin(p * Math.PI) * 6);
    if (dx > x && dx < x + w) ctx.fillRect(dx, dy, 1, 1);
  }
}

const FLOWER_KINDS: { petal: string; shade: string; center: string }[] = [
  { petal: '#f7a8c4', shade: '#d16a93', center: '#ffe27a' }, // pembe
  { petal: '#ffffff', shade: '#c9d3dc', center: '#ffcf3f' }, // papatya
  { petal: '#b9a3ff', shade: '#7f66d6', center: '#fff1a8' }, // lila
  { petal: '#ff7a6b', shade: '#c4473c', center: '#ffe27a' }, // kırmızı
  { petal: '#ffd84a', shade: '#d9a51f', center: '#a8612b' }, // sarı
];

/**
 * Üç çiçekli küçük küme: saplar, yapraklar ve gölgeli taç yaprakları.
 * 14×12 piksel; tabanı en alt satırdır.
 */
export function makeFlowerCluster(seed: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(14, 12);
  const rand = seeded(seed + 3);
  const main = FLOWER_KINDS[seed % FLOWER_KINDS.length]; // renkler kümeler arasında eşit dağılsın
  const second = rand() < 0.5 ? main : FLOWER_KINDS[Math.floor(rand() * FLOWER_KINDS.length)];
  const heads: [number, number, typeof main][] = [
    [3, 4, main],
    [8, 2, second],
    [11, 6, main],
  ];
  ctx.fillStyle = PALETTE.shadow;
  ctx.fillRect(1, 11, 12, 1);
  // Saplar ve yapraklar
  for (const [x, y] of heads) {
    ctx.fillStyle = PALETTE.leafDark;
    ctx.fillRect(x, y + 2, 1, 10 - (y + 2) + 1);
    ctx.fillStyle = PALETTE.leaf;
    ctx.fillRect(x - 2, 9, 2, 1);
    ctx.fillRect(x + 1, 8, 2, 1);
    ctx.fillStyle = PALETTE.leafLight;
    ctx.fillRect(x - 1, 8, 1, 1);
  }
  // Çiçek başları: artı şeklinde taç yaprakları, köşelerde gölge, ortada göbek
  for (const [x, y, k] of heads) {
    ctx.fillStyle = k.shade;
    ctx.fillRect(x - 1, y - 1, 3, 3);
    ctx.fillStyle = k.petal;
    ctx.fillRect(x - 1, y, 3, 1);
    ctx.fillRect(x, y - 1, 1, 3);
    ctx.fillRect(x - 2, y, 1, 1);
    ctx.fillRect(x + 2, y, 1, 1);
    ctx.fillRect(x, y - 2, 1, 1);
    ctx.fillStyle = k.center;
    ctx.fillRect(x, y, 1, 1);
  }
  return c;
}
