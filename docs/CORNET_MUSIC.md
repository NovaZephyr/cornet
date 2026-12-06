# Cornet Music

Cornet Music is a browser-first music experience inspired by Beatbump's separation of concerns. The route remains inside Cornet's React + TanStack Router application and uses the Cornet Studio shell.

## Current architecture

- `src/components/CornetMusic.tsx`: page, queue controls, YouTube IFrame player and library UI.
- `src/lib/music/youtube-music.ts`: typed client for the Cornet Music Search Worker.
- `src/lib/music/storage.ts`: local-only favorites, playlists and listening history.
- `src/lib/music/types.ts`: normalized music entities.
- `src/components/cornet-music-v2.css`: responsive Cornet Studio presentation.
- `workers/music-search/src/index.js`: Cloudflare Worker that calls the unofficial YouTube Music Innertube search endpoint.

## Search service

The Worker is deployed as `cornet-music-search` at:

- `https://cornet-music-search.axd48359.workers.dev/health`
- `POST https://cornet-music-search.axd48359.workers.dev/v1/search` with JSON body `{"query":"artist or song"}`

The Worker validates the query, restricts browser origins to the Cornet Lovable production/preview origins, normalizes track metadata, and caches successful search results briefly at the edge. It does not require a YouTube API key or Google OAuth credentials.

This is a server-side adapter, not an official YouTube Music API. Innertube is undocumented and may change or become restricted. A successful Cloudflare deployment confirms the Worker was accepted by the platform; the live upstream search still needs a runtime smoke test and may fail if YouTube rejects the request.

## Privacy

Favorites, playlists and listening history remain in this browser's localStorage. They are not sent to Cornet's Supabase project. Clearing browser storage or using another browser/device will not sync this library.

## Playback limitations

Playback uses YouTube's official IFrame Player API. It plays a YouTube video in an embedded player; it is not an independent audio-stream resolver. Playback remains subject to video availability, embed restrictions, regional restrictions and browser autoplay policies. Cornet does not download or rehost music.

## Operational checks

1. Open the Worker `/health` URL and confirm it returns JSON with `ok: true`.
2. Send a POST request to `/v1/search` with a query and confirm that the response contains a `tracks` array.
3. Test `/music` in both the Lovable preview and production domain.
4. If upstream search breaks, update only the Worker provider adapter; keep the browser contract stable.

No music library data or listening history should be added to Supabase.
