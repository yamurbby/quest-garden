/**
 * "Üçlü hasat" (üçlü eşleştirme) oyununun kuralları: saf fonksiyonlar, testli.
 *
 * 7×7 tahtada yan yana iki ürünün yeri değiştirilir; aynı türden 3 ya da daha fazlası
 * yatay veya dikey sıralanınca toplanır, üsttekiler düşer, boşluklar yenileriyle dolar.
 *   - 4'lü sıra → "çapa": yatay eşleşmeden satırı, dikeyden sütunu temizleyen ürün
 *   - 5'li sıra ya da L/T şekli → "gökkuşağı tohumu": yer değiştirdiği türün hepsini toplar
 *   - Her toplanan ürün 10 puan; zincirleme düşüşlerde puan katlanır (2×, 3× … en fazla 5×)
 * Sınırlı hamle vardır; hamleler bitince oyun biter.
 *
 * Rastgelelik dışarıdan verilir (rand), böylece testler tekrarlanabilir.
 */
export const SIZE = 7;
export const KINDS = 6;
export const MOVES = 15;
export const POINTS_PER_TILE = 10;
export const SPECIAL_BONUS = 20;
export const MAX_COMBO = 5;

export type Special = 'row' | 'col' | 'bomb';

export interface Tile {
  /** Çizimde taşları takip etmek için benzersiz numara */
  id: number;
  /** 0..KINDS-1; gökkuşağı tohumunun türü yoktur (-1) */
  kind: number;
  special?: Special;
}

export type Board = (Tile | null)[][];
export interface Pos { r: number; c: number }
export type Rand = () => number;

/** Taşlara sırayla numara veren sayaç. */
export function idCounter(start = 1): () => number {
  let n = start;
  return () => n++;
}

const key = (p: Pos) => p.r * SIZE + p.c;
const fromKey = (k: number): Pos => ({ r: Math.floor(k / SIZE), c: k % SIZE });

export function inBounds(p: Pos): boolean {
  return p.r >= 0 && p.r < SIZE && p.c >= 0 && p.c < SIZE;
}

export function isAdjacent(a: Pos, b: Pos): boolean {
  return Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1;
}

export function cloneBoard(board: Board): Board {
  return board.map((row) => row.map((t) => (t ? { ...t } : null)));
}

function randomKind(rand: Rand): number {
  return Math.min(KINDS - 1, Math.floor(rand() * KINDS));
}

// ---- Eşleşmeleri bulma ----

export interface Run {
  cells: Pos[];
  dir: 'h' | 'v';
  kind: number;
}

/** Aynı türden en az 3'lü yatay ve dikey sıralar. */
export function findRuns(board: Board): Run[] {
  const runs: Run[] = [];
  const scan = (dir: 'h' | 'v') => {
    for (let a = 0; a < SIZE; a++) {
      let start = 0;
      for (let b = 1; b <= SIZE; b++) {
        const at = (i: number) => (dir === 'h' ? board[a][i] : board[i][a]);
        const prev = at(start);
        const cur = b < SIZE ? at(b) : null;
        if (cur && prev && cur.kind === prev.kind && cur.kind >= 0) continue;
        if (prev && prev.kind >= 0 && b - start >= 3) {
          const cells: Pos[] = [];
          for (let i = start; i < b; i++) cells.push(dir === 'h' ? { r: a, c: i } : { r: i, c: a });
          runs.push({ cells, dir, kind: prev.kind });
        }
        start = b;
      }
    }
  };
  scan('h');
  scan('v');
  return runs;
}

export function hasMatch(board: Board): boolean {
  return findRuns(board).length > 0;
}

// ---- Temizleme ----

export interface ResolveResult {
  board: Board;
  /** Toplanan taşlar (çizimde patlama efekti için) */
  cleared: { pos: Pos; tile: Tile }[];
  /** Bu adımda oluşan özel taşlar */
  created: Pos[];
  points: number;
}

/**
 * Toplanacak hücreleri, içlerindeki özel taşların etkisiyle genişletir.
 * Çapa satırı/sütunu, temizliğe yakalanan gökkuşağı tohumu ise tahtadaki en kalabalık türü toplar.
 */
function expandSpecials(board: Board, initial: Set<number>): Set<number> {
  const clear = new Set(initial);
  const queue = [...initial];
  const add = (p: Pos) => {
    const k = key(p);
    if (!clear.has(k) && board[p.r][p.c]) {
      clear.add(k);
      queue.push(k);
    }
  };
  while (queue.length) {
    const p = fromKey(queue.pop()!);
    const tile = board[p.r][p.c];
    if (!tile?.special) continue;
    if (tile.special === 'row') for (let c = 0; c < SIZE; c++) add({ r: p.r, c });
    if (tile.special === 'col') for (let r = 0; r < SIZE; r++) add({ r, c: p.c });
    if (tile.special === 'bomb') {
      const kind = mostCommonKind(board);
      forEachTile(board, (t, q) => t.kind === kind && add(q));
    }
  }
  return clear;
}

function forEachTile(board: Board, fn: (tile: Tile, pos: Pos) => void) {
  for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
    const t = board[r][c];
    if (t) fn(t, { r, c });
  }
}

function mostCommonKind(board: Board): number {
  const counts = new Array(KINDS).fill(0);
  forEachTile(board, (t) => t.kind >= 0 && counts[t.kind]++);
  return counts.indexOf(Math.max(...counts));
}

function finishClear(board: Board, initial: Set<number>, cascade: number, created: { pos: Pos; tile: Tile }[]): ResolveResult {
  const next = cloneBoard(board);
  const clearSet = expandSpecials(board, initial);
  // Yeni oluşan özel taşlar yerinde kalır (az önce oluştuğu için hemen patlamaz)
  for (const c of created) clearSet.delete(key(c.pos));
  const cleared: ResolveResult['cleared'] = [];
  for (const k of clearSet) {
    const p = fromKey(k);
    const tile = board[p.r][p.c];
    if (!tile) continue;
    cleared.push({ pos: p, tile });
    next[p.r][p.c] = null;
  }
  for (const c of created) next[c.pos.r][c.pos.c] = c.tile;
  const combo = Math.min(MAX_COMBO, Math.max(1, cascade));
  return {
    board: next,
    cleared,
    created: created.map((c) => c.pos),
    points: cleared.length * POINTS_PER_TILE * combo + created.length * SPECIAL_BONUS,
  };
}

/**
 * Tahtadaki eşleşmeleri toplar. Eşleşme yoksa null.
 * swapped: oyuncunun az önce yer değiştirdiği hücreler (özel taş tercihen orada oluşur).
 */
export function resolveMatches(board: Board, cascade: number, nextId: () => number, swapped: Pos[] = []): ResolveResult | null {
  const runs = findRuns(board);
  if (!runs.length) return null;

  // Ortak hücresi olan sıraları birleştir (L ve T şekilleri)
  const parent = runs.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const owner = new Map<number, number>();
  runs.forEach((run, i) => run.cells.forEach((p) => {
    const k = key(p);
    if (owner.has(k)) parent[find(i)] = find(owner.get(k)!);
    else owner.set(k, i);
  }));
  const clusters = new Map<number, Run[]>();
  runs.forEach((run, i) => {
    const root = find(i);
    clusters.set(root, [...(clusters.get(root) ?? []), run]);
  });

  const initial = new Set<number>();
  const created: { pos: Pos; tile: Tile }[] = [];
  const swappedKeys = new Set(swapped.map(key));
  for (const group of clusters.values()) {
    const cells = new Map<number, Pos>();
    for (const run of group) for (const p of run.cells) cells.set(key(p), p);
    for (const k of cells.keys()) initial.add(k);
    const longest = group.reduce((a, b) => (b.cells.length > a.cells.length ? b : a));
    const crossShape = group.some((r) => r.dir === 'h') && group.some((r) => r.dir === 'v');
    let special: Special | undefined;
    if (longest.cells.length >= 5 || crossShape) special = 'bomb';
    else if (longest.cells.length === 4) special = longest.dir === 'h' ? 'row' : 'col';
    if (!special) continue;
    const at = [...cells.values()].find((p) => swappedKeys.has(key(p))) ?? longest.cells[Math.floor(longest.cells.length / 2)];
    created.push({ pos: at, tile: { id: nextId(), kind: special === 'bomb' ? -1 : longest.kind, special } });
  }
  return finishClear(board, initial, cascade, created);
}

/**
 * Gökkuşağı tohumunun yer değiştirmesi: değiştiği türün hepsini toplar.
 * İki tohum birbiriyle değişirse bütün tahta toplanır. Tohum yoksa null.
 */
export function resolveBombSwap(board: Board, a: Pos, b: Pos): ResolveResult | null {
  const ta = board[a.r][a.c];
  const tb = board[b.r][b.c];
  if (!ta || !tb) return null;
  const aBomb = ta.special === 'bomb';
  const bBomb = tb.special === 'bomb';
  if (!aBomb && !bBomb) return null;
  const initial = new Set<number>();
  if (aBomb && bBomb) {
    forEachTile(board, (_, p) => initial.add(key(p)));
  } else {
    const kind = aBomb ? tb.kind : ta.kind;
    initial.add(key(aBomb ? a : b));
    forEachTile(board, (t, p) => t.kind === kind && initial.add(key(p)));
  }
  // Tohumun kendisi bir daha "en kalabalık türü" patlatmasın
  const plain = cloneBoard(board);
  for (const p of [a, b]) if (plain[p.r][p.c]?.special === 'bomb') plain[p.r][p.c] = { ...plain[p.r][p.c]!, special: undefined };
  const result = finishClear(plain, initial, 1, []);
  // Toplanan listesinde tohum özelliğini koru (çizim için)
  result.cleared = result.cleared.map((c) => ({ ...c, tile: board[c.pos.r][c.pos.c] ?? c.tile }));
  return result;
}

// ---- Düşme ve dolma ----

export interface CollapseResult {
  board: Board;
  /** Yeni gelen taşların id'leri ve sütunlarındaki sırası (0 = en alttaki yeni taş) */
  spawned: { id: number; c: number; order: number }[];
}

/** Boşlukların üstündeki taşlar aşağı düşer; sütunların üstü yeni taşlarla dolar. */
export function collapse(board: Board, rand: Rand, nextId: () => number): CollapseResult {
  const next: Board = Array.from({ length: SIZE }, () => new Array<Tile | null>(SIZE).fill(null));
  const spawned: CollapseResult['spawned'] = [];
  for (let c = 0; c < SIZE; c++) {
    let write = SIZE - 1;
    for (let r = SIZE - 1; r >= 0; r--) {
      const t = board[r][c];
      if (t) next[write--][c] = t;
    }
    let order = 0;
    for (; write >= 0; write--) {
      const tile = { id: nextId(), kind: randomKind(rand) };
      next[write][c] = tile;
      spawned.push({ id: tile.id, c, order: order++ });
    }
  }
  return { board: next, spawned };
}

// ---- Hamleler ----

export function swapTiles(board: Board, a: Pos, b: Pos): Board {
  const next = cloneBoard(board);
  const t = next[a.r][a.c];
  next[a.r][a.c] = next[b.r][b.c];
  next[b.r][b.c] = t;
  return next;
}

/** Bu yer değiştirme bir şey toplar mı? */
export function isValidSwap(board: Board, a: Pos, b: Pos): boolean {
  if (!inBounds(a) || !inBounds(b) || !isAdjacent(a, b)) return false;
  const ta = board[a.r][a.c];
  const tb = board[b.r][b.c];
  if (!ta || !tb) return false;
  if (ta.special === 'bomb' || tb.special === 'bomb') return true;
  return hasMatch(swapTiles(board, a, b));
}

/** Geçerli bir hamle (ipucu için); yoksa null. */
export function findMove(board: Board): [Pos, Pos] | null {
  for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
    const a = { r, c };
    for (const b of [{ r, c: c + 1 }, { r: r + 1, c }]) if (isValidSwap(board, a, b)) return [a, b];
  }
  return null;
}

/** Hazır eşleşmesi olmayan ama en az bir hamlesi olan yeni tahta. */
export function createBoard(rand: Rand, nextId: () => number): Board {
  for (;;) {
    const board: Board = Array.from({ length: SIZE }, () => new Array<Tile | null>(SIZE).fill(null));
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
      let kind: number;
      do kind = randomKind(rand);
      while (
        (c >= 2 && board[r][c - 1]!.kind === kind && board[r][c - 2]!.kind === kind) ||
        (r >= 2 && board[r - 1][c]!.kind === kind && board[r - 2][c]!.kind === kind)
      );
      board[r][c] = { id: nextId(), kind };
    }
    if (findMove(board)) return board;
  }
}

/** Hamle kalmadıysa taşları karıştırır (özel taşlar korunur). */
export function shuffle(board: Board, rand: Rand): Board {
  const tiles: Tile[] = [];
  forEachTile(board, (t) => tiles.push(t));
  for (let attempt = 0; attempt < 200; attempt++) {
    for (let i = tiles.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
    }
    const next: Board = Array.from({ length: SIZE }, (_, r) => tiles.slice(r * SIZE, r * SIZE + SIZE).map((t) => ({ ...t })));
    if (!hasMatch(next) && findMove(next)) return next;
  }
  // Çok nadir: hiçbir karışım işe yaramazsa yepyeni tahta
  return createBoard(rand, idCounter(Math.max(...tiles.map((t) => t.id)) + 1));
}

/**
 * Bir hamlenin tamamını (zincirleme düşüşlerle birlikte) çizim olmadan oynatır.
 * Oyunun kendisi aynı adımları animasyonla tek tek uygular; bu fonksiyon testler ve bot içindir.
 */
export function playMove(board: Board, a: Pos, b: Pos, rand: Rand, nextId: () => number): { board: Board; points: number; steps: number } | null {
  if (!isValidSwap(board, a, b)) return null;
  let current = swapTiles(board, a, b);
  let points = 0;
  let steps = 0;
  let result = resolveBombSwap(current, a, b) ?? resolveMatches(current, 1, nextId, [a, b]);
  while (result) {
    steps++;
    points += result.points;
    current = collapse(result.board, rand, nextId).board;
    result = resolveMatches(current, steps + 1, nextId);
  }
  if (!findMove(current)) current = shuffle(current, rand);
  return { board: current, points, steps };
}
