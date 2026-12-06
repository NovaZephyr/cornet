# Cornet Music

Cornet Music is a browser-first music experience inspired by the separation of concerns used by Beatbump. The route stays in Cornet's React + TanStack Router application and is rendered inside the Cornet Studio shell.

## Current architecture

- `src/components/CornetMusic.tsx`: page, queue controls, YouTube IFrame player and library UI.
- `src/lib/music/youtube-music.ts`: isolated YouTube Music Innertube search adapter.
- `src/lib/music/storage.ts`: local-only favorites, playlists and listening history.
- `src/lib/music/types.ts`: normalized music entities.
- `src/components/cornet-music-v2.css`: responsive Cornet Studio presentation.

## Privacy

Favorites, playlists and listening history are stored in this browser's localStorage. They are not sent to Cornet's Supabase project. Clearing browser storage or using another browser/device will not sync this library. The library can be cleared from the page.

## Search and playback limitations

Search currently calls YouTube Music's undocumented Innertube endpoint from the browser. This endpoint is not a supported public API: Google can change it, restrict it, or block browser-origin requests. If the request fails, use the provided link to open the same query in YouTube Music.

Playback uses YouTube's official IFrame Player API. It requires network access to YouTube and remains subject to video availability, embed restrictions, regional restrictions and browser autoplay policies. Cornet does not download or rehost music.

## Next production step

For a more reliable deployment, move Innertube search and stream resolution behind a small server-side provider adapter (for example a Cloudflare Worker) rather than relying on direct browser requests. Do not expose private credentials or use an untrusted public proxy. Keep the provider replaceable because Innertube is unofficial.
