import type { MusicPlaylist, MusicTrack } from "./types";

const KEYS = {
  favorites: "cornet-music-v3-favorites",
  playlists: "cornet-music-v3-playlists",
  history: "cornet-music-v3-history",
};

const DB_NAME = "cornet-music-library";
const DB_VERSION = 1;
const TRACK_STORE = "local-audio";

type StoredLocalTrack = Omit<MusicTrack, "audioUrl"> & {
  source: "local";
  blob: Blob;
  storedAt: number;
};

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write<T>(key: string, value: T) {
  if (typeof window !== "undefined") {
    try { window.localStorage.setItem(key, JSON.stringify(value)); }
    catch (error) { console.warn("[Cornet Music] No se pudo guardar la biblioteca:", error); }
  }
}

function openAudioDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("Este navegador no permite almacenamiento IndexedDB."));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(TRACK_STORE)) {
        db.createObjectStore(TRACK_STORE, { keyPath: "videoId" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("No se pudo abrir la biblioteca local."));
    request.onblocked = () => reject(new Error("La biblioteca está ocupada en otra pestaña. Cierra otras pestañas de Cornet e inténtalo de nuevo."));
  });
}

async function withTrackStore<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openAudioDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(TRACK_STORE, mode);
    const request = operation(transaction.objectStore(TRACK_STORE));
    let result: T | undefined;
    request.onsuccess = () => { result = request.result; };
    request.onerror = () => {
      db.close();
      reject(request.error || new Error("No se pudo acceder a la biblioteca de audio."));
    };
    transaction.oncomplete = () => {
      db.close();
      resolve(result as T);
    };
    transaction.onabort = () => {
      db.close();
      reject(transaction.error || new Error("La operación de audio fue cancelada."));
    };
    transaction.onerror = () => {
      db.close();
      reject(transaction.error || new Error("Falló el almacenamiento de audio."));
    };
  });
}

export const musicStorage = {
  favorites: () => read<MusicTrack[]>(KEYS.favorites, []),
  playlists: () => read<MusicPlaylist[]>(KEYS.playlists, []),
  history: () => read<MusicTrack[]>(KEYS.history, []),
  saveFavorites: (value: MusicTrack[]) => write(KEYS.favorites, value),
  savePlaylists: (value: MusicPlaylist[]) => write(KEYS.playlists, value),
  saveHistory: (value: MusicTrack[]) => write(KEYS.history, value.slice(0, 50)),
  clear() {
    if (typeof window !== "undefined") Object.values(KEYS).forEach((key) => window.localStorage.removeItem(key));
  },
};

export const localAudioStorage = {
  async save(track: MusicTrack, blob: Blob) {
    const { audioUrl: _temporaryUrl, ...metadata } = track;
    const record: StoredLocalTrack = { ...metadata, source: "local", blob, storedAt: Date.now() };
    await withTrackStore("readwrite", (store) => store.put(record));
  },
  async list(): Promise<Array<{ track: MusicTrack; blob: Blob }>> {
    const records = await withTrackStore<StoredLocalTrack[]>("readonly", (store) => store.getAll());
    return records
      .filter((record) => record.blob instanceof Blob)
      .sort((a, b) => b.storedAt - a.storedAt)
      .map(({ blob, storedAt: _storedAt, ...track }) => ({ track, blob }));
  },
  async remove(videoId: string) {
    await withTrackStore("readwrite", (store) => store.delete(videoId));
  },
  async clear() {
    await withTrackStore("readwrite", (store) => store.clear());
  },
};
