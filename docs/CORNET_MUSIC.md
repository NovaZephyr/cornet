# Cornet Music

Cornet Music is a browser-first music experience inspired by Beatbump's separation of concerns. The route remains inside Cornet's React + TanStack Router application and uses the Cornet Studio shell.

## Current architecture

- `src/components/CornetMusic.tsx`: Cornet Music interface, YouTube/local playback, queue and playlist controls.
- `src/store/music-library.ts`: Zustand store for queue, favorites, playlists, history and track metadata, persisted in localStorage.
- `src/lib/music/lyrics.ts`: LRCLIB client with synchronized LRC parsing and plain-lyrics fallback.
- `src/lib/music/artwork-palette.ts`: extracts an accent color from the current cover when browser canvas access is allowed.
- Media Session, keyboard shortcuts, shuffle/repeat, sleep timer and local-file crossfade are implemented in the Cornet Music player component.
- `src/lib/music/youtube-iframe.ts`: singleton loader and typed wrapper for the official YouTube IFrame Player API.
- `src/lib/music/youtube-music.ts`: typed client for the Cornet Music Search Worker; its URL can be overridden with `VITE_CORNET_MUSIC_SEARCH_URL`.
- `src/lib/music/storage.ts`: legacy localStorage migration helpers plus IndexedDB blob storage for imported audio files.
- `src/lib/music/types.ts`: normalized music entities.
- `src/components/cornet-music-v2.css`: responsive Cornet Studio presentation.
- `workers/music-search/src/index.js`: Cloudflare Worker that calls the unofficial YouTube Music Innertube search endpoint.

## Experience and accessibility

The Music screen includes dedicated loading placeholders for the local library and search results, clearer empty states for the local collection, favorites, playlists, queue and history, and contextual search retry when the search service or network fails. Search submissions are guarded against duplicate in-flight requests and stale responses. Local library restoration reports a recoverable message if browser storage cannot be read.

The /music presentation includes compact layouts for mobile and tablet, safe-area-aware player/video positioning, horizontally scrollable section navigation, responsive Now Playing and lyrics, visible keyboard focus, larger touch targets, and reduced-motion handling. These styles are scoped to the Cornet Music component and do not intentionally change the global Cornet shell.

Manual browser validation is still required for narrow viewport layouts, keyboard/screen-reader behavior, media controls and real playback. The repository currently has no dedicated test script for this component.

## Search service

The Worker is deployed as `cornet-music-search-v2` at:

- `https://cornet-music-search-v2.axd48359.workers.dev/health`
- `POST https://cornet-music-search-v2.axd48359.workers.dev/v1/search` with JSON body `{"query":"artist or song"}`

The Worker validates the query, restricts browser origins to the Cornet Lovable production/preview origins, normalizes track metadata, and caches successful search results (allowed origins include https://cornet.lovable.app and https://id-preview--077aa008-853d-4e9e-9a93-a035ee54e3b8.lovable.app; the old `cornet-music-search` Worker hostname is obsolete and must not be used) briefly at the edge. It does not require a YouTube API key or Google OAuth credentials.

This is a server-side adapter, not an official YouTube Music API. Innertube is undocumented and may change or become restricted. A successful Cloudflare deployment confirms the Worker was accepted by the platform; the live upstream search still needs a runtime smoke test and may fail if YouTube rejects the request.

## Privacy

Favorites, playlists, queue, listening history and track metadata are persisted by Zustand in this browser's localStorage. Imported audio file blobs are stored in IndexedDB (`cornet-music-library`, object store `local-audio`). Temporary object URLs are recreated when Cornet Music loads and are never persisted. The app requests persistent browser storage when the Storage API supports it, but the browser may still deny the request or remove site data under user/browser storage management. Audio files and library data are not sent to Cornet's Supabase project. Clearing site data or using another browser/device will not sync this library.

## Playback limitations

Imported local files play through the browser's native `HTMLAudioElement`, independently of YouTube's player. The user selects files from their device; Cornet stores their blobs locally in IndexedDB and does not upload or rehost them. YouTube Music search remains discovery-only: search results do not provide direct audio streams. Playback of local files remains subject to browser codec support and autoplay policies.

## Playback controls

- Media Session publishes the current track metadata and position to supported browsers and operating-system media controls. Play, pause, previous/next and seek actions are registered where available.
- Keyboard shortcuts: `Space` play/pause, `←` / `→` seek 5 seconds, `↑` / `↓` volume, `N` next, `P` previous, `S` shuffle, `R` cycle repeat modes, and `F` open/close Now Playing. Shortcuts are ignored while typing in inputs, textareas or selects.
- Shuffle selects a random different item from the current queue. Repeat cycles between off, repeat queue and repeat one.
- Sleep timer pauses playback after 15, 30, 45, 60 or 90 minutes. Selecting “Sin temporizador” cancels it.
- Crossfade supports local audio files only, with 2–8 second overlap. It uses two browser audio elements and is intentionally not applied to YouTube: the official single IFrame player cannot overlap two videos.

## Operational checks

1. Open the Worker `/health` URL and confirm it returns JSON with `ok: true`.
2. Send a POST request to `/v1/search` with a query and confirm that the response contains a `tracks` array.
3. Test `/music` in both the Lovable preview and production domain.
4. Search for a video that permits embedding, select it, and verify that the visible YouTube surface loads and the custom play/pause, seek and volume controls respond.
5. Add several tracks to the queue, reorder them with drag and drop, remove one, and verify next/previous behavior.
6. Create a playlist, add tracks from search results, reload, and verify its contents remain available.
7. Import a small audio file, reload `/music`, and confirm the file remains listed and playable.
5. Remove one imported file and confirm it disappears after reloading.
6. Clear the local music library and confirm both localStorage metadata and IndexedDB audio blobs are removed.
7. Open Now Playing and confirm the artwork palette updates, the YouTube surface remains visible, and the LRCLIB state is either synchronized, plain, or a clear no-match message.
8. Test shuffle, all three repeat modes, Media Session actions, keyboard shortcuts and sleep timer.
9. Import two local tracks, enable a 2–8 second crossfade, and confirm the incoming track fades in while the outgoing track fades out. Confirm YouTube playback does not claim to crossfade.
10. If upstream search breaks, update only the Worker provider adapter; keep the browser contract stable.

No music library data or listening history should be added to Supabase.
