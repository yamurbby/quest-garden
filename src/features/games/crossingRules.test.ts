import { describe, expect, it } from 'vitest';
import {
  BASE_LANES,
  FIELD_W,
  POINTS,
  START,
  START_LIVES,
  TILE,
  TURTLE_CYCLE,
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
  onFloat,
  reachRow,
  step,
  touchesCorn,
  turtleState,
  type Lane,
  type Move,
} from './crossingRules';

const easy = buildLanes(0);

describe('civciv geçirme kuralları', () => {
  it('başlangıç ve çayır güvenli, en üst satır hedef', () => {
    expect(evaluate(easy, START.row, START.col * TILE, 0)).toBe('ok');
    expect(evaluate(easy, 6, 64, 123)).toBe('ok');
    expect(evaluate(easy, 0, 64, 5)).toBe('crossed');
  });

  it('inek civcivin üstündeyse çarpar, değilse geçer', () => {
    const lane = laneAt(easy, 10)!;
    const cow = itemsAt(lane, 0)[0];
    expect(evaluate(easy, 10, cow.x, 0)).toBe('bumped');
    expect(evaluate(easy, 10, cow.x + 60, 0)).toBe('ok');
  });

  it('kütük üstünde güvende, suda düşer', () => {
    const lane = laneAt(easy, 5)!;
    const log = itemsAt(lane, 0).find((l) => l.x >= 0 && l.x + l.width < FIELD_W)!;
    expect(onFloat(lane, 0, log.x + 10)).toBe(true);
    expect(evaluate(easy, 5, log.x + 10, 0)).toBe('ok');
    expect(evaluate(easy, 5, log.x + log.width + 4, 0)).toBe('splash');
  });

  it('kütükle birlikte kayar ve kenardan taşarsa düşer', () => {
    expect(driftSpeed(easy, 2)).toBeGreaterThan(0);
    expect(driftSpeed(easy, 3)).toBeLessThan(0);
    expect(driftSpeed(easy, 8)).toBe(0);
    expect(evaluate(easy, 2, FIELD_W, 0)).toBe('splash');
  });

  it('nesneler ekranın bir ucundan çıkıp öbüründen girer', () => {
    for (let t = 0; t < 60; t += 1.7) {
      for (const it of itemsAt(easy[0], t)) {
        expect(it.x).toBeGreaterThanOrEqual(-64);
        expect(it.x).toBeLessThan(FIELD_W + 1);
      }
    }
  });

  it('adımlar alanın dışına çıkmaz', () => {
    expect(step({ x: 0, row: 11 }, 'left')).toEqual({ x: 0, row: 11 });
    expect(step({ x: 0, row: 11 }, 'down')).toEqual({ x: 0, row: 11 });
    expect(step({ x: 0, row: 0 }, 'up')).toEqual({ x: 0, row: 0 });
    expect(step({ x: 32, row: 5 }, 'up')).toEqual({ x: 32, row: 4 });
  });
});

describe('zorluk', () => {
  it('her geçişte artar ve bir sınırda durur', () => {
    expect(difficultyFor(0)).toMatchObject({ speed: 1, logShrink: 0, turtles: false, wagons: 0, extraCow: false });
    expect(difficultyFor(1).speed).toBeGreaterThan(1);
    expect(difficultyFor(1).logShrink).toBe(8);
    expect(difficultyFor(2).turtles).toBe(true);
    expect(difficultyFor(3).wagons).toBe(1);
    expect(difficultyFor(5).wagons).toBe(2);
    expect(difficultyFor(100).speed).toBe(2);
  });

  it('şeritler zorlaştıkça hızlanır, kütükler kısalır ama 2 kareden kısa olmaz', () => {
    const hard = buildLanes(6);
    for (const lane of hard) {
      const base = BASE_LANES.find((b) => b.row === lane.row)!;
      expect(lane.speed).toBeGreaterThan(base.speed);
      if (lane.kind === 'log') for (const i of lane.items) expect(i.width).toBeGreaterThanOrEqual(32);
    }
    expect(laneAt(hard, 3)!.kind).toBe('turtle');
    expect(laneAt(hard, 8)!.items.some((i) => i.wagon)).toBe(true);
    expect(laneAt(hard, 10)!.items.some((i) => i.wagon)).toBe(true);
    // Temel şeritler değişmeden kalır
    expect(BASE_LANES.find((l) => l.row === 3)!.kind).toBe('log');
  });

  it('saman arabası inek gibi çarpar', () => {
    const lanes = buildLanes(3);
    const lane = laneAt(lanes, 8)!;
    const wagon = itemsAt(lane, 0).find((i) => i.wagon)!;
    expect(wagon.width).toBeGreaterThan(30);
    expect(evaluate(lanes, 8, wagon.x + 20, 0)).toBe('bumped');
  });

  it('kaplumbağalar dalarken üstünde durulamaz; sürüler aynı anda dalmaz', () => {
    const lanes = buildLanes(2);
    const lane = laneAt(lanes, 3)!;
    const states = new Set<string>();
    for (let t = 0; t < TURTLE_CYCLE; t += 0.1) states.add(turtleState(0, t));
    expect(states).toEqual(new Set(['up', 'diving', 'under']));
    for (let t = 0; t < TURTLE_CYCLE * 2; t += 0.1) {
      const herd = itemsAt(lane, t)[0];
      const x = herd.x + 8;
      const expected = turtleState(0, t) === 'under' ? 'splash' : 'ok';
      if (x > 0 && x < FIELD_W - 16) expect(evaluate(lanes, 3, x, t)).toBe(expected);
      const under = [0, 1, 2].filter((i) => turtleState(i, t) === 'under').length;
      expect(under).toBeLessThan(3);
    }
  });
});

describe('puan ve canlar', () => {
  it('yeni satırlar, geçiş ve mısır puan kazandırır', () => {
    let run = newRun();
    expect(run.lives).toBe(START_LIVES);
    run = reachRow(run, 10);
    run = reachRow(run, 9);
    expect(run.score).toBe(2 * POINTS.row);
    // Geri gidip yeniden ilerlemek puan getirmez
    run = reachRow(run, 10);
    run = reachRow(run, 9);
    expect(run.score).toBe(2 * POINTS.row);
    run = collectCorn(run);
    expect(run.score).toBe(2 * POINTS.row + POINTS.corn);
    for (let r = 8; r >= 1; r--) run = reachRow(run, r);
    run = crossed(run);
    // 11 satır (son satır dahil) + geçiş + mısır
    expect(run.score).toBe(11 * POINTS.row + POINTS.crossing + POINTS.corn);
    expect(run.crossings).toBe(1);
    expect(run.furthestRow).toBe(START.row);
  });

  it('can bitince oyun biter; canı yanan civciv satır puanlarını baştan kazanabilir', () => {
    let run = reachRow(newRun(), 10);
    run = loseLife(run);
    expect(run.lives).toBe(START_LIVES - 1);
    run = reachRow(run, 10);
    expect(run.score).toBe(2 * POINTS.row);
    run = loseLife(loseLife(run));
    expect(isGameOver(run)).toBe(true);
    expect(loseLife(run).lives).toBe(0);
  });

  it('mısır civcivle örtüşünce toplanır', () => {
    expect(touchesCorn(40, 44)).toBe(true);
    expect(touchesCorn(40, 60)).toBe(false);
    expect(touchesCorn(40, 30)).toBe(false);
  });
});

describe('oyun kazanılabilir', () => {
  /** Basit bir oyuncu: güvenliyse yukarı zıplar, gerekirse yana kaçar, değilse bekler. */
  function play(lanes: Lane[], startT: number): boolean {
    const dt = 0.05;
    let t = startT;
    let pos = { x: START.col * TILE, row: START.row };
    let cooldown = 0;
    const safeFor = (p: { x: number; row: number }, from: number, secs: number) => {
      // Kütükte kayarken konumu da ilerleterek bak
      let x = p.x;
      for (let s = 0; s <= secs; s += dt) {
        const o = evaluate(lanes, p.row, x, from + s);
        if (o === 'bumped' || o === 'splash') return false;
        x += driftSpeed(lanes, p.row) * dt;
      }
      return true;
    };
    for (let i = 0; i < 2400; i++) {
      t += dt;
      pos = { ...pos, x: pos.x + driftSpeed(lanes, pos.row) * dt };
      const now = evaluate(lanes, pos.row, pos.x, t);
      if (now === 'crossed') return true;
      if (now !== 'ok') return false;
      cooldown -= dt;
      if (cooldown > 0) continue;
      const stayOk = safeFor(pos, t, 0.6);
      const candidates: Move[] = stayOk ? ['up'] : ['up', 'left', 'right', 'down'];
      for (const m of candidates) {
        const next = step(pos, m);
        if (next.row === 0 || safeFor(next, t, 0.6)) {
          pos = next;
          cooldown = 0.15;
          break;
        }
      }
    }
    return false;
  }

  const starts = [0, 3.3, 7.1, 12.4, 20, 31.7, 45.2, 58.9];

  it('ilk seviyede farklı zamanlarda başlayınca da karşıya geçilebiliyor', () => {
    const wins = starts.filter((s) => play(buildLanes(0), s)).length;
    expect(wins).toBeGreaterThanOrEqual(6);
  });

  it('kaplumbağalı ve arabalı seviyelerde de kazanılabilir', () => {
    for (const level of [2, 3, 5]) {
      const wins = starts.filter((s) => play(buildLanes(level), s)).length;
      expect(wins, `seviye ${level}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('en yüksek hızda da kazanılabilir', () => {
    const wins = starts.filter((s) => play(buildLanes(20), s)).length;
    expect(wins).toBeGreaterThanOrEqual(2);
  });
});
