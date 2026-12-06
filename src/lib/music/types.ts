export type MusicTrack = {
  id: string;
  title: string;
  artist: string;
  album?: string;
  thumbnail?: string;
  duration?: string;
  videoId: string;
  addedAt: number;
};
export type MusicPlaylist = { id: string; name: string; trackIds: string[]; createdAt: number };
export type MusicSection = "home" | "search" | "library";
