# Cornet Music setup

Cornet Music keeps favorites, playlists, listening history, and its queue in the browser only. It does not write music-library data to Supabase.

## YouTube search

In-app search uses YouTube Data API v3. Create a Google Cloud project, enable **YouTube Data API v3**, create an API key, and restrict the key to this API and the exact Cornet web referrers. Add it as `VITE_YOUTUBE_API_KEY` in the hosting provider's environment variables, then rebuild/redeploy. The browser key is visible to visitors, so referrer and API restrictions are required. Never use a private server credential here.

Without this key, Cornet can still play a pasted YouTube / YouTube Music URL through YouTube's official IFrame Player API and fetch its public oEmbed title/creator metadata, but it cannot display YouTube search results inside the app.

## Lyrics

Lyrics are requested directly from LRCLIB at runtime. Synced LRC lines are highlighted using the official YouTube IFrame Player API playback clock. Lyrics are not copied into Cornet's database or sent to Supabase. Availability and synchronization depend on the matching LRCLIB record and the source video's actual playback.
