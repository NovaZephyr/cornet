export type CornetLyricLine = { time: number; text: string };

export type LrclibRecord = {
  id: number;
  trackName: string;
  artistName: string;
  albumName?: string | null;
  duration?: number;
  plainLyrics?: string | null;
  syncedLyrics?: string | null;
  instrumental?: boolean;
};

export function parseLrc(value: string): CornetLyricLine[] {
  return value.split(/\r?\n/).flatMap((line) => {
    const match = line.match(/^\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]\s*(.*)$/);
    if (!match) return [];
    const fraction = Number((match[3] ?? "0").padEnd(2, "0").slice(0, 2)) / 100;
    return [{ time: Number(match[1]) * 60 + Number(match[2]) + fraction, text: match[4].trim() }];
  }).filter((line) => line.text.length > 0).sort((a, b) => a.time - b.time);
}

export async function findCornetLyrics(track: { title: string; artist: string; duration?: number }): Promise<{ synced: CornetLyricLine[]; plain: string; instrumental: boolean }> {
  const params = new URLSearchParams({ track_name: track.title, artist_name: track.artist });
  if (track.duration && track.duration > 0) params.set("duration", String(Math.round(track.duration)));
  const response = await fetch(`https://lrclib.net/api/get?${params.toString()}`, {
    headers: { "Lrclib-Client": "CornetMusic/1.0 (https://github.com/NovaZephyr/cornet)" },
  });
  if (response.status === 404) {
    const searchParams = new URLSearchParams({ q: `${track.title} ${track.artist}` });
    const searchResponse = await fetch(`https://lrclib.net/api/search?${searchParams.toString()}`, {
      headers: { "Lrclib-Client": "CornetMusic/1.0 (https://github.com/NovaZephyr/cornet)" },
    });
    if (!searchResponse.ok) throw new Error("No se pudieron buscar las letras.");
    const results = await searchResponse.json() as LrclibRecord[];
    const best = results[0];
    if (!best) return { synced: [], plain: "", instrumental: false };
    return { synced: parseLrc(best.syncedLyrics ?? ""), plain: best.plainLyrics ?? "", instrumental: Boolean(best.instrumental) };
  }
  if (!response.ok) throw new Error(response.status === 429 ? "El servicio de letras está ocupado. Inténtalo más tarde." : "No se pudieron cargar las letras.");
  const record = await response.json() as LrclibRecord;
  return { synced: parseLrc(record.syncedLyrics ?? ""), plain: record.plainLyrics ?? "", instrumental: Boolean(record.instrumental) };
}
