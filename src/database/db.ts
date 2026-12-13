/**
 * IndexedDB kurulumu ve sürüm geçişleri.
 *
 * Bu dosya yalnızca veritabanını açar ve küçük, Promise tabanlı yardımcılar sunar.
 * Hangi kaydın nasıl okunup yazılacağı özelliklerin kendi repository dosyalarındadır.
 */

export const DB_NAME = 'quest-garden';
export const DB_VERSION = 3;

export const STORES = {
  tasks: 'tasks',
  completions: 'taskCompletions',
  weeklySummaryViews: 'weeklySummaryViews',
  celebrations: 'dailyCelebrations',
  habits: 'habits',
  gameProgress: 'gameProgress',
} as const;

export type StoreName = (typeof STORES)[keyof typeof STORES];

/**
 * Sürüm geçişleri. Yeni bir sürümde şemayı değiştirmek için DB_VERSION'ı artırın
 * ve buraya yeni bir adım ekleyin; eski adımları değiştirmeyin.
 */
const migrations: Record<number, (db: IDBDatabase, tx: IDBTransaction) => void> = {
  1: (db) => {
    const tasks = db.createObjectStore(STORES.tasks, { keyPath: 'id' });
    tasks.createIndex('status', 'status');
    const completions = db.createObjectStore(STORES.completions, { keyPath: 'id' });
    completions.createIndex('taskId', 'taskId');
    completions.createIndex('completedAt', 'completedAt');
    db.createObjectStore(STORES.weeklySummaryViews, { keyPath: 'weekStartDate' });
    db.createObjectStore(STORES.celebrations, { keyPath: 'date' });
  },
  // Sürüm 2: tekrarlayan görevler (alışkanlıklar)
  2: (db) => {
    db.createObjectStore(STORES.habits, { keyPath: 'id' });
  },
  // Sürüm 3: mini oyun puanları (bahçe süsleri bunlardan hesaplanır)
  3: (db) => {
    db.createObjectStore(STORES.gameProgress, { keyPath: 'id' });
  },
};

let dbPromise: Promise<IDBDatabase> | null = null;

export function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Bu tarayıcı yerel veritabanını (IndexedDB) desteklemiyor.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      const db = request.result;
      const tx = request.transaction!;
      for (let v = event.oldVersion + 1; v <= DB_VERSION; v++) migrations[v]?.(db, tx);
    };
    request.onsuccess = () => {
      const db = request.result;
      // Başka bir sekme yeni sürüme geçerse bağlantıyı bırak.
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('Veritabanı açılamadı.'));
    };
    request.onblocked = () => reject(new Error('Veritabanı başka bir sekmede açık. Diğer sekmeleri kapatıp tekrar deneyin.'));
  });
  return dbPromise;
}

function promisify<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('İşlem iptal edildi.'));
  });
}

export async function getAll<T>(store: StoreName): Promise<T[]> {
  const db = await openDatabase();
  return promisify(db.transaction(store, 'readonly').objectStore(store).getAll() as IDBRequest<T[]>);
}

export async function getByKey<T>(store: StoreName, key: IDBValidKey): Promise<T | undefined> {
  const db = await openDatabase();
  return promisify(db.transaction(store, 'readonly').objectStore(store).get(key) as IDBRequest<T | undefined>);
}

export async function getAllByIndex<T>(store: StoreName, index: string, value: IDBValidKey): Promise<T[]> {
  const db = await openDatabase();
  return promisify(db.transaction(store, 'readonly').objectStore(store).index(index).getAll(value) as IDBRequest<T[]>);
}

/** Kaydı ekler veya günceller; işlem diske yazılınca çözülür. */
export async function put<T>(store: StoreName, value: T): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).put(value);
  await transactionDone(tx);
}

/** Birden çok değişikliği tek ve bölünmez bir işlemde yapar. */
export async function writeTransaction(
  stores: StoreName[],
  work: (tx: IDBTransaction) => void,
): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(stores, 'readwrite');
  work(tx);
  await transactionDone(tx);
}

/** Verilen depoları boşaltıp yeni kayıtlarla doldurur; hepsi tek ve bölünmez bir işlemdir. */
export async function replaceAll(contents: Partial<Record<StoreName, unknown[]>>): Promise<void> {
  const stores = Object.keys(contents) as StoreName[];
  await writeTransaction(stores, (tx) => {
    for (const name of stores) {
      const store = tx.objectStore(name);
      store.clear();
      for (const record of contents[name] ?? []) store.put(record);
    }
  });
}

/** Tarayıcıdan verileri kolayca silmemesini rica eder (destekleniyorsa). */
export async function requestPersistentStorage(): Promise<void> {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      await navigator.storage.persist();
    }
  } catch {
    // Desteklenmiyorsa sorun değil.
  }
}
