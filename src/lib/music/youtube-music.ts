import type { MusicTrack } from "./types";

const ENDPOINT = "https://music.youtube.com/youtubei/v1/search?prettyPrint=false";
const CONTEXT = {
  client: {
    clientName: "WEB_REMIX",
    clientVersion: "1.20260601.03.00",
    hl: "es",
    gl: "PE",
  },
};

function textOf(value: any): string {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (Array.isArray(value.runs)) return value.runs.map((run: any) => run.text ?? "").join("");
  return value.simpleText ?? "";
}

function collectTracks(node: any, output: MusicTrack[]) {
  if (!node || typeof node !== "object") return;
  if (node.musicResponsiveListItemRenderer) {
    const renderer = node.musicResponsiveListItemRenderer;
    const columns = renderer.flexColumns ?? [];
    const title = textOf(columns[0]?.musicResponsiveListItemFlexColumnRenderer?.text);
    const subtitle = textOf(columns[1]?.musicResponsiveListItemFlexColumnRenderer?.text);
    const videoId = renderer.playlistItemData?.videoId
      ?? renderer.navigationEndpoint?.watchEndpoint?.videoId
      ?? renderer.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint?.watchEndpoint?.videoId;
    if (videoId && title) {
      const thumbs = renderer.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails ?? [];
      const duration = textOf(columns[2]?.musicResponsiveListItemFlexColumnRenderer?.text);
      output.push({
        id: videoId, videoId, title, artist: subtitle.split(" • ")[0] || "YouTube Music",
        thumbnail: thumbs.at(-1)?.url, duration, addedAt: Date.now(),
      });
    }
  }
  for (const value of Object.values(node)) {
    if (value && typeof value === "object") {
      if (Array.isArray(value)) value.forEach((entry) => collectTracks(entry, output));
      else collectTracks(value, output);
    }
  }
}

export async function searchYouTubeMusic(query: string): Promise<MusicTrack[]> {
  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ context: CONTEXT, query, params: "EgWKAQIIAWoKEAkQAxAEEAoQBA%3D%3D" }),
  });
  if (!response.ok) throw new Error(`YouTube Music respondió con ${response.status}.`);
  const payload = await response.json();
  const tracks: MusicTrack[] = [];
  collectTracks(payload, tracks);
  return tracks.filter((track, index, all) => all.findIndex((item) => item.videoId === track.videoId) === index).slice(0, 30);
}
