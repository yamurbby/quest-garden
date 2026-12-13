import { useState } from 'react';
import { ChickCrossing } from './ChickCrossing';
import { HarvestMatch } from './HarvestMatch';
import type { GameId } from './progressRules';

const GAMES: { id: GameId; label: string; title: string; intro: string; hint: string }[] = [
  {
    id: 'crossing',
    label: 'Civciv geçir',
    title: 'Civcivi karşıya geçir',
    intro: 'Üç canın var. Her yeni satır 10, her geçiş 100, her mısır 25 puan.',
    hint: 'Telefonda: ok düğmeleri, ekranı kaydırma ya da dokunma (yukarı). Bilgisayarda: ok tuşları veya W A S D. Her geçişten sonra oyun biraz zorlaşır.',
  },
  {
    id: 'match3',
    label: 'Üçlü hasat',
    title: 'Üçlü hasat',
    intro: 'Yan yana iki ürünün yerini değiştir, aynı türden 3 tanesini sırala. 4\'lü sıra çapa, 5\'li sıra ya da L şekli gökkuşağı tohumu verir.',
    hint: 'Telefonda: bir ürünü komşusuna doğru kaydır ya da iki ürüne sırayla dokun. Bilgisayarda: tahtaya tıkla, oklarla gez, Enter ile seç ve okla değiştir. Bir süre beklersen olası bir hamle sallanır.',
  },
];

const STORAGE_KEY = 'quest-garden-break-game';

function initialGame(): GameId {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'crossing' || saved === 'match3') return saved;
  } catch {
    // Depolama kapalıysa varsayılan oyun
  }
  return 'crossing';
}

/** Mola köşesi: kısa mini oyunlar. Toplanan puanlar bahçeye süs olarak döner. */
export function BreakScreen() {
  const [gameId, setGameId] = useState<GameId>(initialGame);
  const game = GAMES.find((g) => g.id === gameId)!;

  const choose = (id: GameId) => {
    setGameId(id);
    try {
      localStorage.setItem(STORAGE_KEY, id);
    } catch {
      // önemli değil
    }
  };

  return (
    <div className="screen">
      <header className="screen-header">
        <p className="eyebrow">Mola köşesi</p>
        <h1>{game.title}</h1>
      </header>
      <div className="segmented game-switch" role="radiogroup" aria-label="Oyun seç">
        {GAMES.map((g) => (
          <button
            key={g.id}
            type="button"
            role="radio"
            aria-checked={g.id === gameId}
            className={g.id === gameId ? 'is-selected' : ''}
            onClick={() => choose(g.id)}
          >
            {g.label}
          </button>
        ))}
      </div>
      <p className="greeting-message">{game.intro} Her 1000 puan bahçene kalıcı bir süs ekler.</p>
      {/* key: oyun değişince öbürü kapanır (yarım kalan puanı kaydedilir) */}
      {gameId === 'crossing' ? <ChickCrossing key="crossing" /> : <HarvestMatch key="match3" />}
      <p className="hint">{game.hint}</p>
    </div>
  );
}
