/** Audio files live in IndexedDB (keyed by blobKey) so they work offline and survive reloads. */
const DB_NAME = 'gtss-audio';
const STORE = 'files';

let dbPromise: Promise<IDBDatabase> | null = null;

function db(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return db().then(
    (d) =>
      new Promise<T>((resolve, reject) => {
        const req = fn(d.transaction(STORE, mode).objectStore(STORE));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      }),
  );
}

const STORED_EVENT = 'gtss:audio-stored';

export const putAudio = (key: string, blob: Blob) =>
  tx('readwrite', (s) => s.put(blob, key)).then(() => {
    window.dispatchEvent(new CustomEvent<string>(STORED_EVENT, { detail: key }));
  });

/** Calls fn with the key of each file stored from now on (e.g. downloaded from the cloud backup). */
export function onAudioStored(fn: (key: string) => void): () => void {
  const handler = (e: Event) => fn((e as CustomEvent<string>).detail);
  window.addEventListener(STORED_EVENT, handler);
  return () => window.removeEventListener(STORED_EVENT, handler);
}
export const deleteAudio = (key: string) => tx('readwrite', (s) => s.delete(key)).then(() => undefined);
export const getAudio = (key: string) => tx<Blob | undefined>('readonly', (s) => s.get(key));

const urls = new Map<string, string>();

/** An object URL for a stored file (cached), or null if it is missing. */
export async function audioUrl(key: string): Promise<string | null> {
  const cached = urls.get(key);
  if (cached) return cached;
  const blob = await getAudio(key);
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  urls.set(key, url);
  return url;
}

export function forgetUrl(key: string) {
  const url = urls.get(key);
  if (url) URL.revokeObjectURL(url);
  urls.delete(key);
}

/** Reads a file's duration in seconds. */
export function readDuration(file: Blob): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const a = new Audio();
    a.preload = 'metadata';
    a.onloadedmetadata = () => {
      resolve(Number.isFinite(a.duration) ? a.duration : 0);
      URL.revokeObjectURL(url);
    };
    a.onerror = () => {
      resolve(0);
      URL.revokeObjectURL(url);
    };
    a.src = url;
  });
}
