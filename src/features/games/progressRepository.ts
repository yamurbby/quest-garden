import { STORES, getByKey, writeTransaction } from '../../database/db';
import { PROGRESS_ID, addRun, emptyProgress, isGameProgress, type GameId, type GameProgress } from './progressRules';

export const progressRepository = {
  async load(): Promise<GameProgress> {
    const record = await getByKey<GameProgress>(STORES.gameProgress, PROGRESS_ID);
    return isGameProgress(record) ? record : emptyProgress();
  },

  /** Okuma ve yazma tek işlemde: iki sekme aynı anda puan eklese de kayıp olmaz. */
  async recordRun(score: number, game: GameId, now = new Date()): Promise<GameProgress> {
    let result: GameProgress = emptyProgress();
    await writeTransaction([STORES.gameProgress], (tx) => {
      const store = tx.objectStore(STORES.gameProgress);
      const request = store.get(PROGRESS_ID);
      request.onsuccess = () => {
        const current = isGameProgress(request.result) ? request.result : emptyProgress();
        result = addRun(current, score, game, now);
        store.put(result);
      };
    });
    return result;
  },
};
