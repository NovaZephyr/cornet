import type { MusicTrack } from "./types";

const DEFAULT_SEARCH_ENDPOINT = "https://cornet-music-search-v2.axd48359.workers.dev/v1/search";
const OBSOLETE_SEARCH_HOST = "cornet-music-search" + ".axd48359.workers.dev";

function resolveSearchEndpoint(): string {
  const override = import.meta.env.VITE_CORNET_MUSIC_SEARCH_URL;
  if (typeof override !== "string" || !override.trim()) return DEFAULT_SEARCH_ENDPOINT;
  try {
    const url = new URL(override.trim());
    if (url.protocol !== "https:" || url.hostname === OBSOLETE_SEARCH_HOST || url.pathname !== "/v1/search") return DEFAULT_SEARCH_ENDPOINT;
    return url.toString();
  } catch {
    return DEFAULT_SEARCH_ENDPOINT;
  }
}

const SEARCH_ENDPOINT = resolveSearchEndpoint();

type SearchResponse = { tracks?: MusicTrack[]; error?: string };

export async function searchYouTubeMusic(query: string): Promise<MusicTrack[]> {
  const normalized = query.trim();
  if (!normalized) return [];
  if (normalized.length > 120) throw new Error("La búsqueda no puede superar los 120 caracteres.");

  const response = await fetch(SEARCH_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query: normalized }),
  });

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
