import type { MusicTrack } from "@/lib/music/types";

export type LyricLine = {
  time: number | null;
  text: string;
};

export type LyricsResult = {
  lines: LyricLine[];
  synced: boolean;
};

type LRCLIBEntry = {
  trackName?: string;
  artistName?: string;
  syncedLyrics?: string | null;
  plainLyrics?: string | null;
};

const parseLrc = (value: string): LyricLine[] => {
  const lines: LyricLine[] = [];
  for (const rawLine of value.split(/\r?\n/)) {
    const matches = [...rawLine.matchAll(/\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g)];
    const text = rawLine.replace(/\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g, "").trim();
    if (!text) continue;
    if (!matches.length) {
      lines.push({ time: null, text });
      continue;
    }
    for (const match of matches) {
      const fraction = match[3] ? Number(`0.${match[3]}`) : 0;
      lines.push({ time: Number(match[1]) * 60 + Number(match[2]) + fraction, text });
    }
  }
  return lines.sort((a, b) => (a.time ?? 0) - (b.time ?? 0));
};

export async function fetchLyrics(track: MusicTrack, signal?: AbortSignal): Promise<LyricsResult | null> {
  const params = new URLSearchParams({ track_name: track.title, artist_name: track.artist });
  if (track.album) params.set("album_name", track.album);
  const duration = Number(track.duration?.split(":").reduce((total, part) => total * 60 + Number(part), 0));
  if (Number.isFinite(duration) && duration > 0) params.set("duration", String(Math.round(duration)));

  const response = await fetch(`https://lrclib.net/api/search?${params.toString()}`, {
    signal,
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error(`LRCLIB respondió con ${response.status}`);
  const entries = await response.json() as LRCLIBEntry[];
  if (!Array.isArray(entries) || !entries.length) return null;

  const normalizedTitle = track.title.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const normalizedArtist = track.artist.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const entry = entries.find((candidate) =>
    candidate.trackName?.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim() === normalizedTitle &&
    candidate.artistName?.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim() === normalizedArtist
  ) ?? entries[0];

  if (entry.syncedLyrics) {
    const lines = parseLrc(entry.syncedLyrics);
    if (lines.length) return { lines, synced: true };
  }
  if (entry.plainLyrics) {
    const lines = entry.plainLyrics.split(/\r?\n/).map((text) => ({ time: null, text: text.trim() })).filter((line) => line.text);
    if (lines.length) return { lines, synced: false };
  }
  return null;
}
