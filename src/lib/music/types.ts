export type MusicTrack = {
  id: string;
  title: string;
  artist: string;
  album?: string;
  thumbnail?: string;
  duration?: string;
  videoId: string;
  addedAt: number;
  /** "youtube" is discovery metadata only; "local" is a browser-owned audio file. */
  source?: "youtube" | "local";
  /** Temporary object URL. Never persist this value to localStorage. */
  audioUrl?: string;
};
export type MusicPlaylist = { id: string; name: string; trackIds: string[]; createdAt: number };
export type MusicSection = "home" | "search" | "library" | "queue";
