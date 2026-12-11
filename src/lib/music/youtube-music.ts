import type { MusicTrack } from "./types";

const SEARCH_ENDPOINT = import.meta.env.VITE_CORNET_MUSIC_SEARCH_URL || "https://cornet-music-search-v2.axd48359.workers.dev/v1/search";

type SearchResponse = { tracks?: MusicTrack[]; error?: string };

export async function searchYouTubeMusic(query: string): Promise<MusicTrack[]> {
  const normalized = query.trim();
  if (!normalized) return [];
  if (normalized.length > 120) throw new Error("La búsqueda no puede superar los 120 caracteres.");

  let response: Response;
  try {
    response = await fetch(SEARCH_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: normalized }),
    });
  } catch {
    throw new Error("No se pudo conectar con el servicio de búsqueda de Cornet Music. Comprueba la conexión e inténtalo de nuevo.");
  }

  let payload: SearchResponse;
  try {
    payload = await response.json();
  } catch {
    throw new Error("El servicio de búsqueda devolvió una respuesta no válida.");
  }

  if (!response.ok) {
    if (response.status === 502) {
      throw new Error("YouTube Music no está respondiendo. Inténtalo de nuevo en unos minutos.");
    }
    throw new Error(payload.error || `La búsqueda falló (HTTP ${response.status}).`);
  }

  return Array.isArray(payload.tracks) ? payload.tracks : [];
}
