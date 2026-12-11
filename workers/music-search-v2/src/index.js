const ENDPOINT = "https://music.youtube.com/youtubei/v1/search?prettyPrint=false";
const CONTEXT = { client: { clientName: "WEB_REMIX", clientVersion: "1.20260601.03.00", hl: "es", gl: "PE" } };
const ALLOWED = /^https:\/\/(?:preview--)?cornet(?:-[a-z0-9-]+)?\.lovable\.app$/i;

const corsHeaders = (origin) => ({
  "Access-Control-Allow-Origin": origin && ALLOWED.test(origin) ? origin : "https://cornet.lovable.app",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
  "Vary": "Origin",
});

const json = (data, status, headers) => new Response(JSON.stringify(data), {
  status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...headers,
  },
});

const textOf = (value) => {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (Array.isArray(value.runs)) return value.runs.map((run) => run.text || "").join("");
  return value.simpleText || "";
};

function collectTracks(root) {
  const found = [];
  const seen = new Set();
  const stack = [root];

  while (stack.length) {
    const node = stack.pop();
    if (!node || typeof node !== "object") continue;

    const renderer = node.musicResponsiveListItemRenderer;
    if (renderer) {
      const columns = renderer.flexColumns || [];
      const title = textOf(columns[0]?.musicResponsiveListItemFlexColumnRenderer?.text);
      const subtitle = textOf(columns[1]?.musicResponsiveListItemFlexColumnRenderer?.text);
      const videoId =
        renderer.playlistItemData?.videoId ||
        renderer.navigationEndpoint?.watchEndpoint?.videoId ||
        renderer.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint?.watchEndpoint?.videoId;

      if (videoId && title && !seen.has(videoId)) {
        seen.add(videoId);
        const thumbnails = renderer.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];
        found.push({
          id: videoId,
          videoId,
          title,
          artist: subtitle.split(" • ")[0] || "YouTube Music",
          thumbnail: thumbnails.at(-1)?.url,
          duration: textOf(columns[2]?.musicResponsiveListItemFlexColumnRenderer?.text),
          addedAt: Date.now(),
        });
      }
    }

    for (const value of Object.values(node)) {
      if (Array.isArray(value)) value.forEach((child) => stack.push(child));
      else if (value && typeof value === "object") stack.push(value);
    }
  }

  return found.slice(0, 30);
}

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get("Origin") || "";
    const headers = corsHeaders(origin);
    const url = new URL(request.url);

    if (origin && !ALLOWED.test(origin)) {
      return json({ error: "Origin not allowed" }, 403, headers);
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }

    if (url.pathname === "/health" && request.method === "GET") {
      return json({
        ok: true,
        service: "cornet-music-search-v2",
        provider: "youtube-music-innertube",
      }, 200, headers);
    }

    if (url.pathname !== "/v1/search" || request.method !== "POST") {
      return json({ error: "Not found" }, 404, headers);
    }

    if (Number(request.headers.get("Content-Length") || 0) > 4096) {
      return json({ error: "Request too large" }, 413, headers);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: "Invalid JSON body" }, 400, headers);
    }

    const query = typeof body?.query === "string" ? body.query.trim() : "";
    if (!query || query.length > 120) {
      return json({ error: "Query must contain 1–120 characters" }, 400, headers);
    }

    const cacheKey = new Request(new URL(
      "/cached-search?q=" + encodeURIComponent(query.toLowerCase()),
      url.origin,
    ));

    try {
      const cached = await caches.default.match(cacheKey);
      if (cached) {
        return json(await cached.json(), 200, { ...headers, "X-Cornet-Cache": "HIT" });
      }
    } catch {
      // Cache is an optimization; provider search must still work without it.
    }

    try {
      const upstream = await fetch(ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Origin": "https://music.youtube.com",
          "Referer": "https://music.youtube.com/",
        },
        body: JSON.stringify({
          context: CONTEXT,
          query,
          params: "EgWKAQIIAWoKEAkQAxAEEAoQBA%3D%3D",
        }),
      });

      if (!upstream.ok) {
        return json({ error: "YouTube Music search failed", upstreamStatus: upstream.status }, 502, headers);
      }

      const result = { tracks: collectTracks(await upstream.json()) };
      try {
        ctx.waitUntil(caches.default.put(
          cacheKey,
          json(result, 200, { "Cache-Control": "public, max-age=120" }),
        ));
      } catch {
        // Ignore cache write failures.
      }

      return json(result, 200, { ...headers, "X-Cornet-Cache": "MISS" });
    } catch {
      return json({ error: "Music provider temporarily unavailable" }, 502, headers);
    }
  },
};
