import type { MusicPlaylist, MusicTrack } from "./types";

const KEYS = {
  favorites: "cornet-music-v3-favorites",
  playlists: "cornet-music-v3-playlists",
  history: "cornet-music-v3-history",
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
  if (typeof window !== "undefined") window.localStorage.setItem(key, JSON.stringify(value));
}

export const musicStorage = {
  favorites: () => read<MusicTrack[]>(KEYS.favorites, []),
  playlists: () => read<MusicPlaylist[]>(KEYS.playlists, []),
  history: () => read<MusicTrack[]>(KEYS.history, []),
  saveFavorites: (value: MusicTrack[]) => write(KEYS.favorites, value),
  savePlaylists: (value: MusicPlaylist[]) => write(KEYS.playlists, value),
  saveHistory: (value: MusicTrack[]) => write(KEYS.history, value.slice(0, 50)),
  clear() {
    Object.values(KEYS).forEach((key) => window.localStorage.removeItem(key));
  },
};
