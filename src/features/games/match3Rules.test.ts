import { describe, expect, it } from 'vitest';
import {
  KINDS,
  MOVES,
  POINTS_PER_TILE,
  SIZE,
  collapse,
  createBoard,
  findMove,
  findRuns,
  hasMatch,
  idCounter,
  isValidSwap,
  playMove,
  resolveBombSwap,
  resolveMatches,
  shuffle,
  type Board,
  type Tile,
} from './match3Rules';

/** Tekrarlanabilir rastgele sayı üreteci. */
function seededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Harflerle tahta: a–f türler, '*' gökkuşağı tohumu, büyük harf yatay çapa (A = a türü, satır temizler).
 * Verilmeyen satırlar eşleşme oluşturmayan bir desenle doldurulur.
 */
function boardFrom(rows: string[]): Board {
  const id = idCounter();
  const filler = (r: number, c: number) => 'abcdef'[(c + (r % 2) * 3 + Math.floor(r / 2)) % 6];
  return Array.from({ length: SIZE }, (_, r) =>
    Array.from({ length: SIZE }, (_, c) => {
      const ch = rows[r]?.[c] ?? filler(r, c);
      if (ch === '*') return { id: id(), kind: -1, special: 'bomb' } as Tile;
      const lower = ch.toLowerCase();
      const tile: Tile = { id: id(), kind: 'abcdef'.indexOf(lower) };
      if (ch !== lower) tile.special = 'row';
      return tile;
    }),
  );
}

describe('üçlü hasat kuralları', () => {
  it('yeni tahtada hazır eşleşme yok ama hamle var', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const board = createBoard(seededRand(seed), idCounter());
      expect(hasMatch(board)).toBe(false);
      expect(findMove(board)).not.toBeNull();
      const kinds = new Set(board.flat().map((t) => t!.kind));
      expect(kinds.size).toBe(KINDS);
    }
  });

  it('üçlü sıraları bulur', () => {
    const board = boardFrom(['aaabcde', 'bcdefab', 'bcdefab', 'b']);
    const runs = findRuns(board);
    expect(runs.some((r) => r.dir === 'h' && r.cells.length === 3 && r.kind === 0)).toBe(true);
    expect(runs.some((r) => r.dir === 'v' && r.kind === 1 && r.cells.length === 3)).toBe(true);
  });

  it('yalnızca eşleşme oluşturan komşu yer değiştirmeler geçerlidir', () => {
    const board = boardFrom(['aabacde', 'cdefcde', 'efcdefc']);
    expect(isValidSwap(board, { r: 0, c: 2 }, { r: 0, c: 3 })).toBe(true);
    expect(isValidSwap(board, { r: 0, c: 0 }, { r: 1, c: 0 })).toBe(false);
    expect(isValidSwap(board, { r: 0, c: 0 }, { r: 2, c: 0 })).toBe(false); // komşu değil
  });

  it('üçlü 30 puan; zincirlerde puan katlanır', () => {
    const board = boardFrom(['aaacdef', 'cdefcde', 'efcdefc']);
    const once = resolveMatches(board, 1, idCounter(100))!;
    expect(once.cleared).toHaveLength(3);
    expect(once.points).toBe(3 * POINTS_PER_TILE);
    expect(once.board[0][0]).toBeNull();
    expect(resolveMatches(board, 3, idCounter(100))!.points).toBe(3 * 3 * POINTS_PER_TILE);
  });

  it('dörtlü sıra çapa, beşli sıra gökkuşağı tohumu bırakır', () => {
    const four = resolveMatches(boardFrom(['aaaacde', 'cdefcde', 'efcdefc']), 1, idCounter(100), [{ r: 0, c: 1 }])!;
    expect(four.created).toEqual([{ r: 0, c: 1 }]);
    expect(four.board[0][1]).toMatchObject({ kind: 0, special: 'row' });
    expect(four.cleared).toHaveLength(3);

    const five = resolveMatches(boardFrom(['aaaaacd', 'cdefcde', 'efcdefc']), 1, idCounter(100))!;
    expect(five.board[0][2]).toMatchObject({ special: 'bomb', kind: -1 });
  });

  it('L şekli de gökkuşağı tohumu bırakır', () => {
    const board = boardFrom(['abcdefc', 'adefcde', 'aaacdef']);
    const result = resolveMatches(board, 1, idCounter(100))!;
    expect(result.created).toHaveLength(1);
    expect(result.cleared).toHaveLength(4);
  });

  it('çapa toplanınca bütün satırı temizler', () => {
    // a türünden üçlü; içindeki büyük A satır çapası
    const result = resolveMatches(boardFrom(['aAacdef', 'cdefcde', 'efcdefc']), 1, idCounter(100))!;
    expect(result.cleared).toHaveLength(SIZE);
    expect(result.board[0].every((t) => t === null)).toBe(true);
  });

  it('gökkuşağı tohumu değiştiği türün hepsini toplar', () => {
    const board = boardFrom(['*bcdefa', 'cdefcde', 'efcdefc']);
    const bCount = board.flat().filter((t) => t!.kind === 1).length;
    const result = resolveBombSwap(board, { r: 0, c: 0 }, { r: 0, c: 1 })!;
    expect(result.cleared).toHaveLength(bCount + 1);
    expect(isValidSwap(board, { r: 0, c: 0 }, { r: 1, c: 0 })).toBe(true);
  });

  it('düşme: taşlar aşağı iner, boşluklar yeni taşlarla dolar', () => {
    const board = boardFrom(['aaacdef', 'cdefcde', 'efcdefc']);
    const cleared = resolveMatches(board, 1, idCounter(100))!.board;
    const below = cleared[2][0]!.id;
    const { board: next, spawned } = collapse(cleared, seededRand(3), idCounter(500));
    expect(next.flat().every((t) => t !== null)).toBe(true);
    expect(spawned).toHaveLength(3);
    expect(next[2][0]!.id).toBe(below); // altındaki taş yerinde kaldı
    expect(next[0][0]!.id).toBeGreaterThanOrEqual(500);
  });

  it('hamle kalmayan tahta karıştırılınca yine oynanabilir', () => {
    const board = createBoard(seededRand(9), idCounter());
    const mixed = shuffle(board, seededRand(10));
    expect(hasMatch(mixed)).toBe(false);
    expect(findMove(mixed)).not.toBeNull();
  });

  it('bir oyun (15 hamle) makul bir puan getirir: ortalama 400–1300', () => {
    // İlk bulduğu hamleyi oynayan basit bir bot
    let total = 0;
    const games = 12;
    for (let seed = 1; seed <= games; seed++) {
      const rand = seededRand(seed * 31);
      const nextId = idCounter();
      let board = createBoard(rand, nextId);
      let score = 0;
      for (let m = 0; m < MOVES; m++) {
        const move = findMove(board)!;
        const result = playMove(board, move[0], move[1], rand, nextId)!;
        expect(result).not.toBeNull();
        expect(hasMatch(result.board)).toBe(false);
        board = result.board;
        score += result.points;
      }
      total += score;
    }
    const average = total / games;
    expect(average).toBeGreaterThan(400);
    expect(average).toBeLessThan(1300);
  });
});
