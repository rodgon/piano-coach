import type { CatalogEntry, ScoreProgressRecord } from '../types/music';

const DB_NAME = 'piano-coach-db';
const DB_VERSION = 1;
const STORE_SCORES = 'imported_scores';
const STORE_PROGRESS = 'progress';
const STORE_FAVS = 'favorites';

export interface StoredImportedScore {
  entry: CatalogEntry;
  content: string | ArrayBuffer;
  format: 'musicxml' | 'mxl';
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_SCORES)) {
        db.createObjectStore(STORE_SCORES, { keyPath: 'entry.id' });
      }
      if (!db.objectStoreNames.contains(STORE_PROGRESS)) {
        db.createObjectStore(STORE_PROGRESS, { keyPath: 'scoreId' });
      }
      if (!db.objectStoreNames.contains(STORE_FAVS)) {
        db.createObjectStore(STORE_FAVS, { keyPath: 'scoreId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveImportedScore(record: StoredImportedScore): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_SCORES, 'readwrite');
    tx.objectStore(STORE_SCORES).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function listImportedScores(): Promise<CatalogEntry[]> {
  try {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_SCORES, 'readonly');
      const req = tx.objectStore(STORE_SCORES).getAll();
      req.onsuccess = () => {
        const rows = (req.result as StoredImportedScore[]) ?? [];
        resolve(
          rows
            .map((r) => r.entry)
            .sort((a, b) => (b.importedAt ?? 0) - (a.importedAt ?? 0)),
        );
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function getImportedScoreData(scoreId: string): Promise<StoredImportedScore | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_SCORES, 'readonly');
    const req = tx.objectStore(STORE_SCORES).get(scoreId);
    req.onsuccess = () => resolve((req.result as StoredImportedScore) ?? null);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteImportedScore(scoreId: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_SCORES, STORE_FAVS, STORE_PROGRESS], 'readwrite');
    tx.objectStore(STORE_SCORES).delete(scoreId);
    tx.objectStore(STORE_FAVS).delete(scoreId);
    tx.objectStore(STORE_PROGRESS).delete(scoreId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadFavorites(): Promise<Set<string>> {
  try {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_FAVS, 'readonly');
      const req = tx.objectStore(STORE_FAVS).getAll();
      req.onsuccess = () => {
        const rows = (req.result as Array<{ scoreId: string }>) ?? [];
        resolve(new Set(rows.map((r) => r.scoreId)));
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return new Set();
  }
}

export async function setFavorite(scoreId: string, active: boolean): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FAVS, 'readwrite');
    const store = tx.objectStore(STORE_FAVS);
    if (active) store.put({ scoreId });
    else store.delete(scoreId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadAllProgress(): Promise<Record<string, ScoreProgressRecord>> {
  try {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PROGRESS, 'readonly');
      const req = tx.objectStore(STORE_PROGRESS).getAll();
      req.onsuccess = () => {
        const map: Record<string, ScoreProgressRecord> = {};
        for (const r of (req.result as ScoreProgressRecord[]) ?? []) {
          map[r.scoreId] = r;
        }
        resolve(map);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return {};
  }
}

export async function recordCompletion(scoreId: string, accuracy: number): Promise<ScoreProgressRecord> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PROGRESS, 'readwrite');
    const store = tx.objectStore(STORE_PROGRESS);
    const getReq = store.get(scoreId);
    let updated: ScoreProgressRecord = {
      scoreId,
      bestAccuracy: accuracy,
      completions: 1,
      lastPracticedAt: Date.now(),
    };
    getReq.onsuccess = () => {
      const existing = getReq.result as ScoreProgressRecord | undefined;
      if (existing) {
        updated = {
          scoreId,
          bestAccuracy: Math.max(existing.bestAccuracy, accuracy),
          completions: existing.completions + 1,
          lastPracticedAt: Date.now(),
        };
      }
      store.put(updated);
    };
    tx.oncomplete = () => resolve(updated);
    tx.onerror = () => reject(tx.error);
  });
}
