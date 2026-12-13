import { useEffect, useRef, useState } from 'react';
import { useAppData } from '../../app/AppDataProvider';
import { sounds } from '../../shared/sound';
import { DecorProgress, GameOverPanel, type GameOverInfo } from './GameParts';
import { FIELD_H, FIELD_W, START_LIVES, newRun, type Move, type Outcome, type RunState } from './crossingRules';
import { CrossingGame, loadGameImages, type GameImages } from './crossingGame';
import { bestFor } from './progressRules';

const KEYS: Record<string, Move> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right',
};

/** Mini oyun: dokunmatik ok düğmeleri, kaydırma ve klavye ile oynanır. Puanlar bahçe süslerine dönüşür. */
export function ChickCrossing() {
  const { gameProgress, recordGame } = useAppData();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<CrossingGame | null>(null);
  if (!gameRef.current) gameRef.current = new CrossingGame();
  const game = gameRef.current;
  // Yalnızca otomatik testlerde (VITE_E2E=1 ile derlenince) oyuna dışarıdan erişim
  if (import.meta.env.VITE_E2E) (window as unknown as { __crossing?: CrossingGame }).__crossing = game;
  const [images, setImages] = useState<GameImages | null>(null);
  const [message, setMessage] = useState<{ text: string; kind: Outcome }>({
    text: 'Civcivi ineklerin arasından ve kütüklerin üstünden geçirip anne tavuğa ulaştır. Mısırları topla!',
    kind: 'ok',
  });
  const [run, setRun] = useState<RunState>(() => newRun());
  const [over, setOver] = useState<GameOverInfo | null>(null);

  // Oyun bitmeden ekrandan çıkılırsa toplanan puan kaybolmasın.
  const banked = useRef(false);
  const latest = useRef({ run, recordGame, gameProgress });
  latest.current = { run, recordGame, gameProgress };

  useEffect(() => {
    game.onMessage = (text, kind) => setMessage({ text, kind });
    game.onRun = (r) => setRun(r);
    game.onGameOver = (r) => {
      banked.current = true;
      const previousBest = bestFor(latest.current.gameProgress, 'crossing');
      setOver({ score: r.score, best: Math.max(previousBest, r.score), newBest: r.score > previousBest && r.score > 0, unlocked: [], saved: false });
      void latest.current.recordGame(r.score, 'crossing').then((result) => {
        if (!result) return;
        if (result.unlocked.length) sounds.unlock();
        setOver((o) => o && { ...o, unlocked: result.unlocked, saved: true });
      });
    };
    return () => {
      const { run: r, recordGame: save } = latest.current;
      if (!banked.current && r.score > 0) void save(r.score, 'crossing');
    };
  }, [game]);

  const restart = () => {
    banked.current = false;
    setOver(null);
    setMessage({ text: 'Yeni oyun! Üç canın var.', kind: 'ok' });
    game.restart();
    canvasRef.current?.focus();
  };

  useEffect(() => {
    let cancelled = false;
    loadGameImages().then((imgs) => !cancelled && setImages(imgs)).catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  // Oyun döngüsü (sekme gizlenince tarayıcı kendiliğinden duraklatır)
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

  // Klavye
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(target.tagName) && !target.classList.contains('dpad-button')) return;
      const move = KEYS[e.key];
      if (!move) return;
      e.preventDefault();
      game.move(move);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [game]);

  // Kaydırma / dokunma: kısa dokunuş = yukarı, kaydırma = o yön
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    pointer.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const start = pointer.current;
    pointer.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.hypot(dx, dy) < 18) game.move('up');
    else if (Math.abs(dx) > Math.abs(dy)) game.move(dx > 0 ? 'right' : 'left');
    else game.move(dy > 0 ? 'down' : 'up');
  };

  const pad = (move: Move, label: string, symbol: string) => (
    <button
      type="button"
      className={`dpad-button dpad-${move}`}
      aria-label={label}
      disabled={over !== null}
      onPointerDown={(e) => {
        e.preventDefault();
        game.move(move);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          game.move(move);
        }
      }}
    >
      {symbol}
    </button>
  );

  // Süs ilerlemesi: kayıtlı toplam + bu oyunda toplanan (henüz kaydedilmemişse)
  const pending = over?.saved || banked.current ? 0 : run.score;

  return (
    <div className="crossing">
      <div className="crossing-hud" aria-label="Oyun durumu">
        <div className="hud-chip hud-score">
          <span className="hud-label">Puan</span>
          <strong data-testid="score">{run.score}</strong>
        </div>
        <div className="hud-chip hud-lives" aria-label={`${run.lives} can`}>
          {Array.from({ length: START_LIVES }, (_, i) => (
            <span key={i} className={i < run.lives ? 'heart is-full' : 'heart'} aria-hidden="true">♥</span>
          ))}
        </div>
        <div className="hud-chip">
          <span className="hud-label">Seviye</span>
          <strong>{run.crossings + 1}</strong>
        </div>
        <div className="hud-chip">
          <span className="hud-label">Rekor</span>
          <strong>{Math.max(bestFor(gameProgress, 'crossing'), run.score)}</strong>
        </div>
      </div>

      <div className="crossing-frame">
        <canvas
          ref={canvasRef}
          width={FIELD_W}
          height={FIELD_H}
          className="crossing-canvas"
          role="img"
          tabIndex={-1}
          aria-label="Civcivi karşıya geçir oyun alanı"
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
        />
        {over && <GameOverPanel info={over} onRestart={restart} />}
      </div>

      <p className={`crossing-message is-${message.kind}`} role="status" aria-live="polite">
        {message.text}
      </p>
      <div className="dpad" aria-label="Yön düğmeleri">
        {pad('up', 'Yukarı zıpla', '▲')}
        {pad('left', 'Sola zıpla', '◀')}
        {pad('right', 'Sağa zıpla', '▶')}
        {pad('down', 'Aşağı zıpla', '▼')}
      </div>

      <DecorProgress totalPoints={gameProgress.totalPoints + pending} />
    </div>
  );
}
