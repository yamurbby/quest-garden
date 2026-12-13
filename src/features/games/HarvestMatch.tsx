import { useEffect, useRef, useState } from 'react';
import { useAppData } from '../../app/AppDataProvider';
import { sounds } from '../../shared/sound';
import { DecorProgress, GameOverPanel, type GameOverInfo } from './GameParts';
import { CANVAS_SIZE, Match3Game, loadMatch3Images, type Match3Images } from './match3Game';
import { MOVES, type Pos } from './match3Rules';
import { bestFor } from './progressRules';

const KEYS: Record<string, 'up' | 'down' | 'left' | 'right' | 'select' | 'cancel'> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right',
  Enter: 'select', ' ': 'select', Escape: 'cancel',
};

type MessageKind = 'ok' | 'good' | 'great' | 'bad';

/** Üçlü hasat: yan yana iki ürünün yerini değiştir, aynı türden 3'ü sırala. */
export function HarvestMatch() {
  const { gameProgress, recordGame } = useAppData();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Match3Game | null>(null);
  if (!gameRef.current) gameRef.current = new Match3Game();
  const game = gameRef.current;
  if (import.meta.env.VITE_E2E) (window as unknown as { __match3?: Match3Game }).__match3 = game;

  const [images, setImages] = useState<Match3Images | null>(null);
  const [, setTick] = useState(0);
  const [message, setMessage] = useState<{ text: string; kind: MessageKind }>({
    text: 'Yan yana iki ürünün yerini değiştir; aynı türden 3 tanesini sıraya diz.',
    kind: 'ok',
  });
  const [over, setOver] = useState<GameOverInfo | null>(null);

  const banked = useRef(false);
  const latest = useRef({ recordGame, gameProgress });
  latest.current = { recordGame, gameProgress };

  useEffect(() => {
    game.onChange = () => setTick((n) => n + 1);
    game.onMessage = (text, kind) => setMessage({ text, kind });
    game.onGameOver = (score) => {
      banked.current = true;
      const previousBest = bestFor(latest.current.gameProgress, 'match3');
      setOver({ score, best: Math.max(previousBest, score), newBest: score > previousBest && score > 0, unlocked: [], saved: false });
      void latest.current.recordGame(score, 'match3').then((result) => {
        if (!result) return;
        if (result.unlocked.length) sounds.unlock();
        setOver((o) => o && { ...o, unlocked: result.unlocked, saved: true });
      });
    };
    return () => {
      // Oyun yarıda bırakılırsa toplanan puan kaybolmasın
      if (!banked.current && game.score > 0) void latest.current.recordGame(game.score, 'match3');
    };
  }, [game]);

  useEffect(() => {
    let cancelled = false;
    loadMatch3Images().then((imgs) => !cancelled && setImages(imgs)).catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!images || !ctx) return;
    let frame = 0;
    let last = performance.now();
    const loop = (t: number) => {
      game.update(Math.min(0.05, (t - last) / 1000));
      last = t;
      game.draw(ctx, images);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [images, game]);

  const restart = () => {
    banked.current = false;
    setOver(null);
    setMessage({ text: `Yeni oyun! ${MOVES} hamlen var.`, kind: 'ok' });
    game.restart();
    canvasRef.current?.focus();
  };

  // Dokunma: ekrandaki konumu tuvalin piksel koordinatına çevir
  const toCell = (e: React.PointerEvent): Pos | null => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return game.cellAt(((e.clientX - rect.left) / rect.width) * CANVAS_SIZE, ((e.clientY - rect.top) / rect.height) * CANVAS_SIZE);
  };
  const press = useRef<{ x: number; y: number; cell: Pos; swiped: boolean } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    const cell = toCell(e);
    if (!cell) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    press.current = { x: e.clientX, y: e.clientY, cell, swiped: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const p = press.current;
    if (!p || p.swiped) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    const threshold = (canvasRef.current!.getBoundingClientRect().width / CANVAS_SIZE) * 8;
    if (Math.hypot(dx, dy) < threshold) return;
    p.swiped = true;
    game.swipe(p.cell, Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
  };
  const onPointerUp = () => {
    const p = press.current;
    press.current = null;
    if (p && !p.swiped) game.tap(p.cell);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const k = KEYS[e.key];
    if (!k) return;
    e.preventDefault();
    game.key(k);
  };

  const pending = over || banked.current ? 0 : game.score;

  return (
    <div className="crossing">
      <div className="crossing-hud" aria-label="Oyun durumu">
        <div className="hud-chip hud-score">
          <span className="hud-label">Puan</span>
          <strong data-testid="score">{game.score}</strong>
        </div>
        <div className={game.movesLeft <= 3 && !over ? 'hud-chip is-low' : 'hud-chip'}>
          <span className="hud-label">Hamle</span>
          <strong data-testid="moves">{game.movesLeft}</strong>
        </div>
        <div className="hud-chip">
          <span className="hud-label">Rekor</span>
          <strong>{Math.max(bestFor(gameProgress, 'match3'), game.score)}</strong>
        </div>
      </div>

      <div className="crossing-frame">
        <canvas
          ref={canvasRef}
          width={CANVAS_SIZE}
          height={CANVAS_SIZE}
          className="crossing-canvas match-canvas"
          tabIndex={0}
          role="application"
          aria-label="Üçlü hasat oyun tahtası. Oklarla gez, Enter ile seç, sonra okla yer değiştir."
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => (press.current = null)}
          onKeyDown={onKeyDown}
        />
        {over && <GameOverPanel info={over} onRestart={restart} />}
      </div>

      <p className={`crossing-message is-${message.kind === 'bad' ? 'bumped' : message.kind === 'ok' ? 'ok' : 'crossed'}`} role="status" aria-live="polite">
        {message.text}
      </p>

      <DecorProgress totalPoints={gameProgress.totalPoints + pending} />
    </div>
  );
}
