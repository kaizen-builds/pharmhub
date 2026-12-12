// Tiny IndexedDB helper. Voice studio recordings are kept on this device
// so they survive a refresh and can be played on patient cards right away.

const DB_NAME = 'pharmhub';
const DB_VERSION = 1;
let dbPromise = null;

function openDB() {
  if (!('indexedDB' in window)) return Promise.reject(new Error('IndexedDB unavailable'));
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('clips')) db.createObjectStore('clips');
        if (!db.objectStoreNames.contains('captions')) db.createObjectStore('captions');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function tx(store, mode, fn) {
  return openDB().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    const out = fn(s);
    t.oncomplete = () => resolve(out && 'result' in out ? out.result : undefined);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}

export async function idbGet(store, key) {
  try { return await tx(store, 'readonly', (s) => s.get(key)); } catch { return undefined; }
}

export async function idbSet(store, key, value) {
  return tx(store, 'readwrite', (s) => s.put(value, key));
}

export async function idbDelete(store, key) {
  return tx(store, 'readwrite', (s) => s.delete(key));
}

// All entries whose key starts with `prefix`, e.g. "ig/".
export async function idbEntries(store, prefix = '') {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const out = [];
      const t = db.transaction(store, 'readonly');
      const range = prefix ? IDBKeyRange.bound(prefix, `${prefix}￿`) : undefined;
      const req = t.objectStore(store).openCursor(range);
      req.onsuccess = () => {
        const c = req.result;
        if (c) { out.push({ key: c.key, value: c.value }); c.continue(); } else resolve(out);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}
