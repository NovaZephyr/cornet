import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { MusicPlaylist, MusicTrack } from "@/lib/music/types";
import { musicStorage } from "@/lib/music/storage";

type MusicLibraryState = {
  favorites: MusicTrack[];
  playlists: MusicPlaylist[];
  history: MusicTrack[];
  queue: MusicTrack[];
  catalog: Record<string, MusicTrack>;
  addToQueue: (track: MusicTrack) => void;
  removeFromQueue: (videoId: string) => void;
  reorderQueue: (from: number, to: number) => void;
  setQueue: (tracks: MusicTrack[]) => void;
  rememberTracks: (tracks: MusicTrack[]) => void;
  restoreLocalTracks: (tracks: MusicTrack[]) => void;
  toggleFavorite: (track: MusicTrack) => void;
  addHistory: (track: MusicTrack) => void;
  createPlaylist: (name: string, firstTrack?: MusicTrack) => string;
  deletePlaylist: (playlistId: string) => void;
  addToPlaylist: (playlistId: string, track: MusicTrack) => void;
  removeFromPlaylist: (playlistId: string, videoId: string) => void;
  removeTrackReferences: (videoId: string) => void;
  clearHistory: () => void;
  clearLibrary: () => void;
};

const remember = (catalog: Record<string, MusicTrack>, track: MusicTrack) => ({
  ...catalog,
  [track.videoId]: { ...track, audioUrl: undefined },
});

export const useMusicLibraryStore = create<MusicLibraryState>()(
  persist(
    (set) => ({
      favorites: musicStorage.favorites(),
      playlists: musicStorage.playlists(),
      history: musicStorage.history(),
      queue: [],
      catalog: {},
      addToQueue: (track) => set((state) => ({
        catalog: remember(state.catalog, track),
        queue: state.queue.some((item) => item.videoId === track.videoId)
          ? state.queue
          : [...state.queue, track],
      })),
      removeFromQueue: (videoId) => set((state) => ({
        queue: state.queue.filter((track) => track.videoId !== videoId),
      })),
      reorderQueue: (from, to) => set((state) => {
        if (from < 0 || to < 0 || from >= state.queue.length || to >= state.queue.length || from === to) return state;
        const queue = [...state.queue];
        const [moved] = queue.splice(from, 1);
        queue.splice(to, 0, moved);
        return { queue };
      }),
      setQueue: (tracks) => set((state) => ({
        queue: tracks,
        catalog: tracks.reduce(remember, state.catalog),
      })),
      rememberTracks: (tracks) => set((state) => ({
        catalog: tracks.reduce(remember, state.catalog),
      })),
      restoreLocalTracks: (tracks) => set((state) => {
        const restored = new Map(tracks.map((track) => [track.videoId, track]));
        const restore = (items: MusicTrack[]) => items.map((track) => restored.get(track.videoId) ?? track);
        return {
          favorites: restore(state.favorites),
          history: restore(state.history),
          queue: restore(state.queue),
          catalog: { ...state.catalog, ...Object.fromEntries(tracks.map((track) => [track.videoId, track])) },
        };
      }),
      toggleFavorite: (track) => set((state) => ({
        favorites: state.favorites.some((item) => item.videoId === track.videoId)
          ? state.favorites.filter((item) => item.videoId !== track.videoId)
          : [track, ...state.favorites],
        catalog: remember(state.catalog, track),
      })),
      addHistory: (track) => set((state) => ({
        history: [track, ...state.history.filter((item) => item.videoId !== track.videoId)].slice(0, 50),
        catalog: remember(state.catalog, track),
      })),
      createPlaylist: (name, firstTrack) => {
        const id = crypto.randomUUID();
        set((state) => ({
          playlists: [{ id, name, trackIds: firstTrack ? [firstTrack.videoId] : [], createdAt: Date.now() }, ...state.playlists],
          catalog: firstTrack ? remember(state.catalog, firstTrack) : state.catalog,
        }));
        return id;
      },
      deletePlaylist: (playlistId) => set((state) => ({
        playlists: state.playlists.filter((playlist) => playlist.id !== playlistId),
      })),
      addToPlaylist: (playlistId, track) => set((state) => ({
        playlists: state.playlists.map((playlist) => playlist.id !== playlistId || playlist.trackIds.includes(track.videoId)
          ? playlist
          : { ...playlist, trackIds: [...playlist.trackIds, track.videoId] }),
        catalog: remember(state.catalog, track),
      })),
      removeFromPlaylist: (playlistId, videoId) => set((state) => ({
        playlists: state.playlists.map((playlist) => playlist.id === playlistId
          ? { ...playlist, trackIds: playlist.trackIds.filter((id) => id !== videoId) }
          : playlist),
      })),
      removeTrackReferences: (videoId) => set((state) => {
        const catalog = { ...state.catalog };
        delete catalog[videoId];
        return {
          favorites: state.favorites.filter((track) => track.videoId !== videoId),
          history: state.history.filter((track) => track.videoId !== videoId),
          queue: state.queue.filter((track) => track.videoId !== videoId),
          playlists: state.playlists.map((playlist) => ({ ...playlist, trackIds: playlist.trackIds.filter((id) => id !== videoId) })),
          catalog,
        };
      }),
      clearHistory: () => set({ history: [] }),
      clearLibrary: () => set({ favorites: [], playlists: [], history: [], queue: [], catalog: {} }),
    }),
    {
      name: "cornet-music-v4",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        favorites: state.favorites,
        playlists: state.playlists,
        history: state.history,
        queue: state.queue.filter((track) => track.source !== "local"),
        catalog: Object.fromEntries(Object.entries(state.catalog).filter(([, track]) => track.source !== "local")),
      }),
    },
  ),
);

export const selectPlaylistTracks = (playlist: MusicPlaylist, catalog: Record<string, MusicTrack>) =>
  playlist.trackIds.map((id) => catalog[id]).filter((track): track is MusicTrack => Boolean(track));
