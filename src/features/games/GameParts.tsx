/**
 * Mini oyunların ortak parçaları: süs ilerleme çubuğu ve "Oyun bitti" paneli.
 */
import { nextDecorationProgress, type Decoration } from '../garden/decorations';

/** Sıradaki bahçe süsüne ilerleme (kayıtlı toplam + henüz kaydedilmemiş puan). */
export function DecorProgress({ totalPoints }: { totalPoints: number }) {
  const progress = nextDecorationProgress(totalPoints);
  return (
    <div className="decor-progress">
      {progress ? (
        <>
          <div className="decor-progress-text">
            <span>Sıradaki süs: <strong>{progress.next.name}</strong></span>
            <span>{Math.min(progress.have, progress.need)} / {progress.need}</span>
          </div>
          <div
            className="decor-progress-bar"
            role="progressbar"
            aria-label="Sıradaki süse ilerleme"
            aria-valuemin={0}
            aria-valuemax={progress.need}
            aria-valuenow={Math.min(progress.have, progress.need)}
          >
            <span style={{ width: `${Math.min(100, (progress.have / progress.need) * 100)}%` }} />
          </div>
        </>
      ) : (
        <p className="decor-progress-text">Bütün süsleri topladın! Bahçen rengârenk.</p>
      )}
    </div>
  );
}

export interface GameOverInfo {
  score: number;
  best: number;
  newBest: boolean;
  unlocked: Decoration[];
  saved: boolean;
}

export function GameOverPanel({ info, onRestart }: { info: GameOverInfo; onRestart: () => void }) {
  return (
    <div className="game-over" role="dialog" aria-label="Oyun bitti">
      <p className="game-over-title">Oyun bitti</p>
      <p className="game-over-score">{info.score} puan</p>
      <p className="game-over-best">{info.newBest ? 'Yeni rekor!' : `Rekor: ${info.best}`}</p>
      {info.unlocked.map((d) => (
        <p key={d.id} className="game-over-unlock">Bahçene yeni süs geldi: {d.name}!</p>
      ))}
      <button type="button" className="primary-button" onClick={onRestart} autoFocus>
        Yeniden oyna
      </button>
    </div>
  );
}
