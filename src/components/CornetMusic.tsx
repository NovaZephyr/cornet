import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  AudioLines, Disc3, Heart, Library, ListMusic, Music2, Pause, Play,
  Plus, Search, SkipBack, SkipForward, Trash2, Volume2, Upload, FolderOpen,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { localAudioStorage, musicStorage } from "@/lib/music/storage";
import { searchYouTubeMusic } from "@/lib/music/youtube-music";
import { loadYouTubeIframeApi, type YouTubePlayer } from "@/lib/music/youtube-iframe";
import type { MusicPlaylist, MusicSection, MusicTrack } from "@/lib/music/types";
import "./cornet-music-v2.css";

const fallbackThumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
const formatTime = (value: number) => {
  if (!Number.isFinite(value) || value < 0) return "0:00";
  return `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, "0")}`;
};

export function CornetMusic() {
  const [section, setSection] = useState<MusicSection>("home");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<MusicTrack[]>([]);
  const [favorites, setFavorites] = useState<MusicTrack[]>([]);
  const [playlists, setPlaylists] = useState<MusicPlaylist[]>([]);
  const [history, setHistory] = useState<MusicTrack[]>([]);
  const [queue, setQueue] = useState<MusicTrack[]>([]);
  const [localTracks, setLocalTracks] = useState<MusicTrack[]>([]);
  const [current, setCurrent] = useState<MusicTrack | null>(null);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(75);
  const [expanded, setExpanded] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const youtubeMountRef = useRef<HTMLDivElement | null>(null);
  const youtubePlayerRef = useRef<YouTubePlayer | null>(null);
  const [youtubeReady, setYoutubeReady] = useState(false);\n  const youtubeLoadedIdRef = useRef<string | null>(null);\n  const volumeRef = useRef(volume);\n  volumeRef.current = volume;\n  const isYoutubeCurrent = Boolean(current && current.source !== "local");
  const objectUrlsRef = useRef<Map<string, string>>(new Map());
  const queueRef = useRef(queue);
  const currentRef = useRef(current);\n  const playTrackRef = useRef<(track: MusicTrack, addHistory?: boolean) => void>(() => undefined);
  queueRef.current = queue;
  currentRef.current = current;

  useEffect(() => {
    setFavorites(musicStorage.favorites());
    setPlaylists(musicStorage.playlists());
    setHistory(musicStorage.history());
    let cancelled = false;
    void localAudioStorage.list().then((records) => {
      if (cancelled) return;
      const restored = records.map(({ track, blob }) => {
        const audioUrl = URL.createObjectURL(blob);
        objectUrlsRef.current.set(track.videoId, audioUrl);
        return { ...track, audioUrl };
      });
      setLocalTracks(restored);
    }).catch((cause) => {
      if (!cancelled) setError(cause instanceof Error ? cause.message : "No se pudo restaurar tu biblioteca local.");
    });
    return () => { cancelled = true; };
  }, []);
  useEffect(() => musicStorage.saveFavorites(favorites.filter((track) => track.source !== "local")), [favorites]);
  useEffect(() => musicStorage.savePlaylists(playlists), [playlists]);
  useEffect(() => musicStorage.saveHistory(history.filter((track) => track.source !== "local")), [history]);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = "metadata";
    audioRef.current = audio;
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onTime = () => setElapsed(audio.currentTime || 0);
    const onMetadata = () => setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    const onEnded = () => {
      setPlaying(false);
      const list = queueRef.current;
      const index = list.findIndex((track) => track.videoId === currentRef.current?.videoId);
      const nextTrack = list[index + 1];
      if (nextTrack?.source === "local" && nextTrack.audioUrl) playTrack(nextTrack, false);
    };
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("loadedmetadata", onMetadata);
    audio.addEventListener("ended", onEnded);
    return () => {
      audio.pause(); audio.removeAttribute("src"); audio.load();
      audio.removeEventListener("play", onPlay); audio.removeEventListener("pause", onPause);
      audio.removeEventListener("timeupdate", onTime); audio.removeEventListener("loadedmetadata", onMetadata);
      audio.removeEventListener("ended", onEnded);
      objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      objectUrlsRef.current.clear(); audioRef.current = null;
    };
  }, []);

  useEffect(() => { if (audioRef.current) audioRef.current.volume = volume / 100; }, [volume]);

  // Keep one visible IFrame instance for the current YouTube session; loadVideoById switches tracks without replacing its DOM node.
  useEffect(() => {
    if (!isYoutubeCurrent || !youtubeMountRef.current) return;
    let cancelled = false;
    let player: YouTubePlayer | null = null;
    setYoutubeReady(false);
    void loadYouTubeIframeApi().then((YT) => {
      if (cancelled || !youtubeMountRef.current) return;
      const initialTrack = currentRef.current;
      if (!initialTrack || initialTrack.source === "local") return;
      player = new YT.Player(youtubeMountRef.current, {
        width: "100%",
        height: "200",
        videoId: initialTrack.videoId,
        playerVars: {
          autoplay: 1,
          controls: 0,
          playsinline: 1,
          rel: 0,
          enablejsapi: 1,
          origin: window.location.origin,
        },
        events: {
          onReady: ({ target }) => {
            if (cancelled) return;
            youtubePlayerRef.current = target;
            youtubeLoadedIdRef.current = currentRef.current?.videoId ?? null;
            target.setVolume(volumeRef.current);
            target.playVideo();
            setYoutubeReady(true);
          },
          onStateChange: ({ data, target }) => {
            if (cancelled) return;
            setPlaying(data === 1);
            const activeTrack = currentRef.current;
            if (data === 1 && activeTrack && activeTrack.source !== "local") {
              setDuration(target.getDuration() || 0);
              setHistory((items) => [activeTrack, ...items.filter((item) => item.videoId !== activeTrack.videoId)].slice(0, 50));
            }
            if (data === 0) {
              const list = queueRef.current;
              const index = list.findIndex((track) => track.videoId === activeTrack?.videoId);
              if (list[index + 1]) playTrackRef.current(list[index + 1], false);
            }
          },
          onError: () => setError("YouTube no pudo reproducir este vídeo. Puede estar restringido o no disponible."),
        },
      });
    }).catch((cause) => setError(cause instanceof Error ? cause.message : "No se pudo iniciar YouTube."));
    return () => {
      cancelled = true;
      youtubePlayerRef.current = null;
      youtubeLoadedIdRef.current = null;
      player?.destroy();
      setYoutubeReady(false);
    };
  }, [isYoutubeCurrent]);

  useEffect(() => {
    if (!isYoutubeCurrent || !youtubeReady || !current) return;
    if (youtubeLoadedIdRef.current === current.videoId) return;
    youtubeLoadedIdRef.current = current.videoId;
    youtubePlayerRef.current?.loadVideoById(current.videoId);
  }, [current?.videoId, isYoutubeCurrent, youtubeReady]);

  useEffect(() => {
    if (isYoutubeCurrent) youtubePlayerRef.current?.setVolume(volume);
  }, [volume, isYoutubeCurrent]);


