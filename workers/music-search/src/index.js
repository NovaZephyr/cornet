const YT_ENDPOINT = "https://music.youtube.com/youtubei/v1/search?prettyPrint=false";
const CONTEXT = { client: { clientName: "WEB_REMIX", clientVersion: "1.20260601.03.00", hl: "es", gl: "PE" } };
const ALLOWED_ORIGIN = /^https:\/\/(?:(?:preview--)?cornet(?:-[a-z0-9-]+)?\.lovable\.app|(?:id-)?preview--077aa008-853d-4e9e-9a93-a035ee54e3b8\.lovable\.app|077aa008-853d-4e9e-9a93-a035ee54e3b8\.lovableproject\.com)$/i;

function cors(origin) {
  return {
    "Access-Control-Allow-Origin": origin && ALLOWED_ORIGIN.test(origin) ? origin : "https://cornet.lovable.app",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}
function json(data, status, headers) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers } });
}
function textOf(value) {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (Array.isArray(value.runs)) return value.runs.map((run) => run.text || "").join("");
  return value.simpleText || "";
}
function collectTracks(root) {
  const found = [], seen = new Set(), stack = [root];
  while (stack.length) {
    const node = stack.pop();
    if (!node || typeof node !== "object") continue;
    const renderer = node.musicResponsiveListItemRenderer;
    if (renderer) {
      const columns = renderer.flexColumns || [];
      const title = textOf(columns[0]?.musicResponsiveListItemFlexColumnRenderer?.text);
      const subtitle = textOf(columns[1]?.musicResponsiveListItemFlexColumnRenderer?.text);
      const videoId = renderer.playlistItemData?.videoId || renderer.navigationEndpoint?.watchEndpoint?.videoId || renderer.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint?.watchEndpoint?.videoId;
      if (videoId && title && !seen.has(videoId)) {
        seen.add(videoId);
        const thumbs = renderer.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];
        found.push({ id: videoId, videoId, title, artist: subtitle.split(" • ")[0] || "YouTube Music", thumbnail: thumbs.at(-1)?.url, duration: textOf(columns[2]?.musicResponsiveListItemFlexColumnRenderer?.text), addedAt: Date.now() });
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
    const origin = request.headers.get("Origin") || "", headers = cors(origin), url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (url.pathname === "/health" && request.method === "GET") return json({ ok: true, service: "cornet-music-search-v2", provider: "youtube-music-innertube" }, 200, headers);
    if (url.pathname !== "/v1/search" || request.method !== "POST") return json({ error: "Not found" }, 404, headers);
    if (origin && !ALLOWED_ORIGIN.test(origin)) return json({ error: "Origin not allowed" }, 403, headers);
    if (Number(request.headers.get("Content-Length") || 0) > 4096) return json({ error: "Request too large" }, 413, headers);
    let body;
    try { body = await request.json(); } catch { return json({ error: "Invalid JSON body" }, 400, headers); }
    const query = typeof body?.query === "string" ? body.query.trim() : "";
    if (!query || query.length > 120) return json({ error: "Query must contain 1–120 characters" }, 400, headers);
    const cacheKey = new Request(new URL("/cached-search?q=" + encodeURIComponent(query.toLowerCase()), url.origin));
    const cached = await caches.default.match(cacheKey);
    if (cached) return json(await cached.json(), 200, { ...headers, "X-Cornet-Cache": "HIT" });
    try {
      const upstream = await fetch(YT_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Origin": "https://music.youtube.com", "Referer": "https://music.youtube.com/" },
        body: JSON.stringify({ context: CONTEXT, query, params: "EgWKAQIIAWoKEAkQAxAEEAoQBA%3D%3D" })
      });
      if (!upstream.ok) return json({ error: "YouTube Music search failed", upstreamStatus: upstream.status }, 502, headers);
      const tracks = collectTracks(await upstream.json()), result = { tracks };
      ctx.waitUntil(caches.default.put(cacheKey, json(result, 200, { "Cache-Control": "public, max-age=120" })));
      return json(result, 200, { ...headers, "X-Cornet-Cache": "MISS" });
    } catch {
      return json({ error: "Music provider temporarily unavailable" }, 502, headers);
    }
  }
};